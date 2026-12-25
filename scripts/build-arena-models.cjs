// Turn each landmark painting into a wide panorama inside a small GLB.
// JPEG-in-GLB is used because the native GL texture loader is not documented to read WebP.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const pad = (buffer, fill) => Buffer.concat([buffer, Buffer.alloc((4 - (buffer.length % 4)) % 4, fill)]);

// line: where the painting's own foreground starts (0 top, 1 bottom); the 3D ground begins there.
// strip: the part of the left side, without the landmark, that is reused to widen the view.
// twin: mirror the right edge instead, for buildings that run out of the picture.
// cut: drop objects sliced by the right edge. branches: [x0, x1, y0, y1] areas whose cropped
// tree branches are replaced by sky, because half a tree cannot be widened; wipe also clears clouds
// that the branches overlapped.
const arenas = {
  palace: { line: 0.79, twin: true },
  'great-wall': { line: 0.785, twin: true, wipe: true, branches: [[0, 0.32, 0, 0.26]] },
  'taj-mahal': { line: 0.83, strip: 0.3, wipe: true, branches: [[0, 0.36, 0, 0.14], [0, 0.3, 0.14, 0.3], [0, 0.15, 0.3, 0.372], [0, 0.03, 0.372, 0.41]] },
  'liberty-harbor': { line: 0.77, strip: 0.44, cut: 0.93, branches: [[0, 0.36, 0, 0.262], [0, 0.045, 0.262, 0.36]] },
  colosseum: { line: 0.71, strip: 0.44, cut: 0.94, branches: [[0, 0.42, 0, 0.31]] },
  'eiffel-tower': { line: 0.785, strip: 0.55, cut: 0.93, wipe: true, branches: [[0, 0.4, 0, 0.12], [0, 0.34, 0.12, 0.32], [0.125, 0.34, 0.27, 0.36], [0, 0.06, 0.32, 0.46]] },
};
const side = 0.55; // extra width on each side, in picture widths
const sky = 0.27; // extra sky above, in picture heights
const below = 0.02;
const worldWidth = 77; // one picture width, in scene units
const outWidth = 3072;

const isSky = (r, g, b) => b > 150 && b > g * 0.98 && b > r * 0.96;

/** Typical clear-sky colour of each row, smoothed down the picture. */
function skyRows(data, w, rows) {
  const colors = [];
  for (let y = 0; y < rows; y++) {
    const found = [];
    for (let x = 0; x < w; x += 3) {
      const i = (y * w + x) * 3;
      if (isSky(data[i], data[i + 1], data[i + 2])) found.push([data[i], data[i + 1], data[i + 2]]);
    }
    // Clouds are the brightest pixels, so the lower-middle value is open sky.
    found.sort((p, q) => p[0] + p[1] - q[0] - q[1]);
    colors.push(found.length > 20 ? found[Math.floor(found.length * 0.4)] : colors[y - 1]);
  }
  return colors.map((_, y) => [0, 1, 2].map((c) => {
    let sum = 0, n = 0;
    for (let k = Math.max(0, y - 9); k <= Math.min(rows - 1, y + 9); k++) { sum += colors[k][c]; n++; }
    return sum / n;
  }));
}

function clearBranches(data, w, h, areas, rows, wipe) {
  const grow = 5;
  for (const [x0, x1, y0, y1] of areas) {
    const left = Math.round(x0 * w), right = Math.round(x1 * w), top = Math.round(y0 * h), bottom = Math.round(y1 * h);
    const hit = new Uint8Array(w * h);
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
      const i = (y * w + x) * 3;
      if (!wipe && isSky(data[i], data[i + 1], data[i + 2])) continue;
      for (let v = Math.max(top, y - grow); v <= Math.min(bottom - 1, y + grow); v++) hit.fill(1, v * w + Math.max(left, x - grow), v * w + Math.min(right, x + grow + 1));
    }
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++)
      if (hit[y * w + x]) {
        const i = (y * w + x) * 3;
        // Fade back into the painted sky, so a lamp's glow is not cut by a straight edge.
        const edge = isSky(data[i], data[i + 1], data[i + 2]) ? Math.min(1, (bottom - y) / 40, (right - x) / 40) : 1;
        for (let c = 0; c < 3; c++) data[i + c] += (rows[y][c] - data[i + c]) * edge;
      }
  }
}

async function panorama(id, { line, strip = 0.5, twin, cut = 1, branches = [], wipe = false }) {
  const { data, info } = await sharp(path.join(root, `assets/ui/locations/${id}.webp`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const rows = skyRows(data, w, Math.round(h * 0.47));
  clearBranches(data, w, h, branches, rows, wipe);
  const ext = Math.round(w * side), up = Math.round(h * sky), kept = Math.round(h * (line + below));
  const W = w + ext * 2, H = up + kept, out = Buffer.alloc(W * H * 3);
  const fold = (v, n) => { const m = ((v % (2 * n)) + 2 * n) % (2 * n); return m < n ? m : 2 * n - 1 - m; };
  const s = Math.round(w * strip), feather = Math.round(w * 0.05), edge = Math.round(w * cut);
  const slope = rows[0].map((v, c) => (v - rows[60][c]) / 60);
  for (let y = 0; y < H; y++) {
    const sy = y - up;
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      if (sy < 0) {
        // The sky above the painting continues its own gradient.
        for (let c = 0; c < 3; c++) out[o + c] = Math.max(0, Math.min(255, rows[0][c] + slope[c] * -sy * 0.5));
        continue;
      }
      const px = x - ext;
      const reused = () => fold(s - 1 - (px - (edge - feather)), s);
      let a, b = 0, mix = 0;
      if (px < 0) a = fold(px, s);
      else if (twin) a = fold(px, w);
      else if (px < edge - feather) a = px;
      else if (px < edge) { a = px; b = reused(); mix = (px - (edge - feather)) / feather; } // melt the edge into the strip
      else a = reused();
      // Blend the first rows into the added sky.
      const join = Math.min(1, sy / 24);
      for (let c = 0; c < 3; c++) {
        const va = data[(sy * w + a) * 3 + c];
        const v = mix ? va + (data[(sy * w + b) * 3 + c] - va) * mix : va;
        out[o + c] = rows[0][c] + (v - rows[0][c]) * join;
      }
    }
  }
  const image = await sharp(out, { raw: { width: W, height: H, channels: 3 } }).resize(outWidth).jpeg({ quality: 84, mozjpeg: true, progressive: false }).toBuffer();
  const unit = worldWidth / w;
  return { image, right: (W * unit) / 2, top: (h * line + up) * unit, bottom: (h * line - kept) * unit };
}

async function run() {
  const out = path.join(root, 'assets/models/arenas');
  fs.mkdirSync(out, { recursive: true });
  await Promise.all(Object.entries(arenas).map(async ([id, options]) => {
    const { image, right, top, bottom } = await panorama(id, options);
    const floats = (...v) => Buffer.from(new Float32Array(v).buffer);
    const parts = [
      floats(-right, bottom, 0, right, bottom, 0, right, top, 0, -right, top, 0),
      floats(0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1),
      floats(0, 1, 1, 1, 1, 0, 0, 0),
      Buffer.from(new Uint16Array([0, 1, 2, 0, 2, 3]).buffer),
      image,
    ];
    let offset = 0;
    const bufferViews = parts.map((part) => {
      const view = { buffer: 0, byteOffset: offset, byteLength: part.length };
      offset += pad(part, 0).length;
      return view;
    });
    const bin = Buffer.concat(parts.map((part) => pad(part, 0)));
    const json = pad(Buffer.from(JSON.stringify({
      asset: { version: '2.0', generator: 'build-arena-models' }, scene: 0, scenes: [{ nodes: [0] }],
      nodes: [{ name: 'Landmark', mesh: 0 }],
      meshes: [{ name: 'Landmark', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
      materials: [{ name: 'Landmark', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 } }],
      textures: [{ source: 0, sampler: 0 }], samplers: [{ magFilter: 9729, minFilter: 9729, wrapS: 33071, wrapT: 33071 }],
      images: [{ name: id, mimeType: 'image/jpeg', bufferView: 4 }],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 4, type: 'VEC3', min: [-right, bottom, 0], max: [right, top, 0] },
        { bufferView: 1, componentType: 5126, count: 4, type: 'VEC3' },
        { bufferView: 2, componentType: 5126, count: 4, type: 'VEC2' },
        { bufferView: 3, componentType: 5123, count: 6, type: 'SCALAR' },
      ],
      bufferViews, buffers: [{ byteLength: bin.length }],
    })), 0x20);
    const header = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
    header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + json.length + bin.length, 8);
    jh.writeUInt32LE(json.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
    bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
    const file = path.join(out, `${id}.glb`);
    fs.writeFileSync(file, Buffer.concat([header, jh, json, bh, bin]));
    if (process.env.PREVIEW) fs.writeFileSync(path.join(process.env.PREVIEW, `pano-${id}.jpg`), image);
    console.log(`${id}.glb ${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  }));
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
