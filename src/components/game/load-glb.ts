import { Asset } from "expo-asset";
import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

const glbCache = new Map<number, Promise<ArrayBuffer>>();

const GLB_JSON_CHUNK = 0x4e4f534a;
const GLB_BIN_CHUNK = 0x004e4942;

type GlbImage = {
  name?: string;
  mimeType?: string;
  bufferView?: number;
  uri?: string;
};

type GlbBufferView = {
  byteOffset?: number;
  byteLength: number;
};

type GlbJson = {
  images?: GlbImage[];
  bufferViews?: GlbBufferView[];
  [key: string]: unknown;
};

function mimeToExt(mimeType?: string): string {
  if (mimeType === "image/jpeg") return "jpg";
  if (mimeType === "image/webp") return "webp";
  return "png";
}

function encodeUtf8(str: string): Uint8Array {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str);
  }
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return new Uint8Array(bytes);
}

function decodeUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== "undefined") {
    return new TextDecoder("utf-8").decode(bytes);
  }
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

/**
 * Hermes cannot create Blobs from ArrayBuffers, which breaks GLTFLoader's default
 * embedded-image path. On native, extract embedded images into cache files and
 * rewrite their GLB JSON entries to `file://` URIs so R3F's TextureLoader can
 * upload them straight through EXGL.
 */
async function unpackEmbeddedImagesForNative(moduleId: number, raw: ArrayBuffer): Promise<ArrayBuffer> {
  const view = new DataView(raw);
  const magic = view.getUint32(0, true);
  if (magic !== 0x46546c67) return raw; // Not a binary glTF header

  const version = view.getUint32(4, true);
  const jsonLen = view.getUint32(12, true);
  const jsonType = view.getUint32(16, true);
  if (jsonType !== GLB_JSON_CHUNK) return raw;

  const jsonBytes = new Uint8Array(raw, 20, jsonLen);
  const json = JSON.parse(decodeUtf8(jsonBytes)) as GlbJson;
  const images = json.images;
  const bufferViews = json.bufferViews;
  if (!images?.length || !bufferViews?.length) return raw;

  const hasEmbedded = images.some((img) => img.bufferView !== undefined);
  if (!hasEmbedded) return raw;

  const binHeaderOffset = 20 + jsonLen;
  if (binHeaderOffset + 8 > raw.byteLength) return raw;
  const binLen = view.getUint32(binHeaderOffset, true);
  const binType = view.getUint32(binHeaderOffset + 4, true);
  if (binType !== GLB_BIN_CHUNK) return raw;

  const binStart = binHeaderOffset + 8;
  const texDir = new Directory(Paths.cache, `glb-tex-${moduleId}`);
  if (!texDir.exists) {
    texDir.create({ intermediates: true, idempotent: true });
  }

  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    if (img.bufferView === undefined) continue;
    const bv = bufferViews[img.bufferView];
    if (!bv) continue;

    const ext = mimeToExt(img.mimeType);
    const outFile = new File(texDir, `tex_${i}_${bv.byteLength}.${ext}`);
    if (!outFile.exists) {
      const slice = new Uint8Array(raw, binStart + (bv.byteOffset ?? 0), bv.byteLength);
      outFile.create({ intermediates: true, overwrite: true });
      await outFile.write(slice);
    }

    delete img.bufferView;
    delete img.mimeType;
    img.uri = outFile.uri;
  }

  const nextJsonRaw = encodeUtf8(JSON.stringify(json));
  const nextJsonPad = (4 - (nextJsonRaw.length % 4)) % 4;
  const nextJsonLen = nextJsonRaw.length + nextJsonPad;

  const binSlice = new Uint8Array(raw, binStart, binLen);
  const totalLen = 12 + 8 + nextJsonLen + 8 + binSlice.byteLength;
  const out = new Uint8Array(totalLen);
  const outView = new DataView(out.buffer);

  outView.setUint32(0, magic, true);
  outView.setUint32(4, version, true);
  outView.setUint32(8, totalLen, true);

  outView.setUint32(12, nextJsonLen, true);
  outView.setUint32(16, GLB_JSON_CHUNK, true);
  out.set(nextJsonRaw, 20);
  for (let p = 0; p < nextJsonPad; p++) {
    out[20 + nextJsonRaw.length + p] = 0x20;
  }

  const nextBinHdr = 20 + nextJsonLen;
  outView.setUint32(nextBinHdr, binSlice.byteLength, true);
  outView.setUint32(nextBinHdr + 4, GLB_BIN_CHUNK, true);
  out.set(binSlice, nextBinHdr + 8);

  return out.buffer;
}

function readGlbBuffer(moduleId: number): Promise<ArrayBuffer> {
  const existing = glbCache.get(moduleId);
  if (existing) return existing;

  const promise = (async () => {
    const asset = Asset.fromModule(moduleId);
    await asset.downloadAsync();

    if (Platform.OS === "web") {
      const response = await fetch(asset.uri);
      if (!response.ok) {
        throw new Error(`Failed to fetch 3D model (${response.status})`);
      }
      return response.arrayBuffer();
    }

    const localUri = asset.localUri ?? asset.uri;
    if (!localUri) {
      throw new Error("3D model asset has no readable URI");
    }
    const raw = await new File(localUri).arrayBuffer();
    return unpackEmbeddedImagesForNative(moduleId, raw);
  })().catch((error) => {
    glbCache.delete(moduleId);
    throw error;
  });

  glbCache.set(moduleId, promise);
  return promise;
}

export async function loadGlbFromModule(moduleId: number): Promise<GLTF> {
  const buffer = await readGlbBuffer(moduleId);
  const loader = new GLTFLoader();
  return new Promise<GLTF>((resolve, reject) => {
    loader.parse(buffer.slice(0), "", resolve, reject);
  });
}
