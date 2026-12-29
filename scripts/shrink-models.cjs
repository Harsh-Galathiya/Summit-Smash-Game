/**
 * Stores the fighters and weapons in a more compact way: node scripts/shrink-models.cjs [file.glb ...]
 * Positions and textures are not touched. Skin weights, normals, colours and texture coordinates get the
 * smallest number format that looks the same, blend shapes keep only the points that move, and data that the
 * game never reads is left out. Running it again changes nothing.
 */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const models = path.join(root, 'assets/models');
const files = process.argv.length > 2 ? process.argv.slice(2)
  : [models, path.join(models, 'props')].flatMap((dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.glb')).map((f) => path.join(dir, f)));
// hero-polish.ts replaces the head of this model, so its old pieces are never drawn.
const undrawn = { 'trump_character.glb': ['Eyebrows', 'Eyelids', 'Eyes_and_Details', 'Hair_Strands', 'Hair_Volume', 'Mouth'] };

const arrays = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const sizes = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function shrink(file) {
  const raw = fs.readFileSync(file), jsonSize = raw.readUInt32LE(12);
  const json = JSON.parse(raw.subarray(20, 20 + jsonSize)), bin = raw.subarray(28 + jsonSize);
  const viewBytes = (i) => { const v = json.bufferViews[i], at = v.byteOffset ?? 0; return bin.subarray(at, at + v.byteLength); };
  const values = (view, offset, type, count, size, stride) => {
    const T = arrays[type], w = T.BYTES_PER_ELEMENT, out = new T(count * size), from = viewBytes(view), step = stride ?? size * w;
    for (let i = 0; i < count; i++) Buffer.from(out.buffer).set(from.subarray(offset + i * step, offset + i * step + size * w), i * size * w);
    return out;
  };
  const read = (index) => {
    const a = json.accessors[index], size = sizes[a.type], T = arrays[a.componentType];
    const out = a.bufferView === undefined ? new T(a.count * size) : values(a.bufferView, a.byteOffset ?? 0, a.componentType, a.count, size, json.bufferViews[a.bufferView].byteStride);
    if (a.sparse) {
      const at = values(a.sparse.indices.bufferView, a.sparse.indices.byteOffset ?? 0, a.sparse.indices.componentType, a.sparse.count, 1);
      const v = values(a.sparse.values.bufferView, a.sparse.values.byteOffset ?? 0, a.componentType, a.sparse.count, size);
      at.forEach((p, i) => out.set(v.subarray(i * size, i * size + size), p * size));
    }
    return out;
  };

  const unused = new Set(undrawn[path.basename(file)] ?? []), silent = new Set();
  json.nodes.forEach((node, i) => { if (unused.has(node.name)) { delete node.mesh; delete node.skin; delete node.weights; silent.add(i); } });
  for (const clip of json.animations ?? []) {
    // Faces follow the voice and the match, so only the kind of face a clip moves matters, not its keys.
    clip.channels = clip.channels.filter(({ target }) => !(silent.has(target.node) && target.path === 'weights'));
    const kept = [...new Set(clip.channels.map((c) => c.sampler))];
    clip.channels.forEach((c) => { c.sampler = kept.indexOf(c.sampler); });
    clip.samplers = kept.map((i) => clip.samplers[i]);
  }
  /** Drops the list entries nobody points to. `each` visits every holder of an index. */
  const prune = (name, each) => {
    if (!json[name]) return;
    const used = new Set(); each((o, k) => used.add(o[k]));
    const map = new Map([...used].sort((a, b) => a - b).map((old, i) => [old, i]));
    each((o, k) => { o[k] = map.get(o[k]); });
    json[name] = json[name].filter((_, i) => used.has(i));
    if (!json[name].length) delete json[name];
  };
  prune('meshes', (f) => json.nodes.forEach((n) => n.mesh !== undefined && f(n, 'mesh')));
  const primitives = json.meshes.flatMap((m) => m.primitives);
  prune('materials', (f) => primitives.forEach((p) => p.material !== undefined && f(p, 'material')));
  prune('textures', (f) => (json.materials ?? []).forEach((m) => {
    const walk = (o) => { for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') { if (/texture$/i.test(k) && v.index !== undefined) f(v, 'index'); walk(v); } };
    walk(m);
  }));
  prune('images', (f) => (json.textures ?? []).forEach((t) => f(t, 'source')));

  // Build the data again, sharing whatever is identical.
  const chunks = [], views = [], accessors = [], shared = new Map();
  let length = 0;
  const addView = (bytes, extra = {}) => {
    const key = JSON.stringify(extra) + Buffer.from(bytes).toString('base64');
    if (shared.has(key)) return shared.get(key);
    const pad = (4 - (length % 4)) % 4;
    chunks.push(Buffer.alloc(pad), Buffer.from(bytes)); length += pad;
    views.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...extra }); length += bytes.length;
    shared.set(key, views.length - 1);
    return views.length - 1;
  };
  const bytesOf = (a) => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
  const addAccessor = (accessor) => {
    const key = 'accessor' + JSON.stringify(accessor);
    if (!shared.has(key)) { accessors.push(accessor); shared.set(key, accessors.length - 1); }
    return shared.get(key);
  };
  const plain = (index, extra) => {
    const { count, type, componentType, normalized, min, max } = json.accessors[index];
    return addAccessor({ bufferView: addView(bytesOf(read(index)), extra), componentType, count, type, ...(normalized && { normalized }), ...(min && { min, max }) });
  };
  /** Whole numbers for one attribute. Each point starts at a multiple of four bytes. */
  const packed = (T, componentType, type, count, size, fill) => {
    const wide = Math.ceil(size * T.BYTES_PER_ELEMENT / 4) * 4 / T.BYTES_PER_ELEMENT, out = new T(count * wide);
    for (let i = 0; i < count; i++) fill(out, i * wide, i);
    const extra = { target: 34962, ...(wide !== size && { byteStride: wide * T.BYTES_PER_ELEMENT }) };
    return addAccessor({ bufferView: addView(bytesOf(out), extra), componentType, count, type, normalized: true });
  };
  let quantized = (json.extensionsUsed ?? []).includes('KHR_mesh_quantization');
  const attribute = (name, index) => {
    const a = json.accessors[index], extra = { target: 34962 };
    if (name === 'WEIGHTS_0' && a.componentType === 5126) {
      const v = read(index);
      return packed(Uint8Array, 5121, 'VEC4', a.count, 4, (out, at, i) => {
        const w = [0, 1, 2, 3].map((k) => v[i * 4 + k]), sum = w[0] + w[1] + w[2] + w[3] || 1, exact = w.map((x) => x / sum * 255), n = exact.map(Math.floor);
        // The parts always add up to one, so a point never shrinks towards the middle.
        const order = [0, 1, 2, 3].sort((p, q) => exact[q] - n[q] - (exact[p] - n[p]));
        for (let left = 255 - n[0] - n[1] - n[2] - n[3], k = 0; left > 0; left--, k++) n[order[k % 4]]++;
        out.set(n, at);
      });
    }
    if (name === 'NORMAL' && a.componentType === 5126) {
      quantized = true;
      const v = read(index);
      return packed(Int16Array, 5122, 'VEC3', a.count, 3, (out, at, i) => { for (let k = 0; k < 3; k++) out[at + k] = Math.round(Math.max(-1, Math.min(1, v[i * 3 + k])) * 32767); });
    }
    if (name === 'COLOR_0' && a.componentType === 5123) {
      const v = read(index), size = sizes[a.type];
      return packed(Uint8Array, 5121, a.type, a.count, size, (out, at, i) => { for (let k = 0; k < size; k++) out[at + k] = Math.round(v[i * size + k] / 257); });
    }
    if (name === 'TEXCOORD_0' && a.componentType === 5126) {
      const v = read(index);
      if (v.every((x) => x >= 0 && x <= 1)) return packed(Uint16Array, 5123, 'VEC2', a.count, 2, (out, at, i) => { for (let k = 0; k < 2; k++) out[at + k] = Math.round(v[i * 2 + k] * 65535); });
    }
    if (sizes[a.type] * arrays[a.componentType].BYTES_PER_ELEMENT % 4) {
      const v = read(index), size = sizes[a.type];
      return packed(arrays[a.componentType], a.componentType, a.type, a.count, size, (out, at, i) => out.set(v.subarray(i * size, i * size + size), at));
    }
    return plain(index, extra);
  };
  /** Only the points that a blend shape moves. */
  const target = (index) => {
    const a = json.accessors[index], v = read(index), moved = [];
    for (let i = 0; i < a.count; i++) if (v[i * 3] || v[i * 3 + 1] || v[i * 3 + 2]) moved.push(i);
    if (!moved.length || moved.length * 14 > a.count * 12) return addAccessor({ bufferView: addView(bytesOf(v), { target: 34962 }), componentType: 5126, count: a.count, type: 'VEC3', min: a.min, max: a.max });
    const kept = new Float32Array(moved.length * 3);
    moved.forEach((p, i) => kept.set(v.subarray(p * 3, p * 3 + 3), i * 3));
    return addAccessor({ componentType: 5126, count: a.count, type: 'VEC3', min: a.min, max: a.max,
      sparse: { count: moved.length, indices: { bufferView: addView(bytesOf(Uint16Array.from(moved))), componentType: 5123 }, values: { bufferView: addView(bytesOf(kept)) } } });
  };
  for (const p of primitives) {
    for (const [name, index] of Object.entries(p.attributes)) p.attributes[name] = attribute(name, index);
    if (p.indices !== undefined) p.indices = plain(p.indices, { target: 34963 });
    for (const t of p.targets ?? []) for (const [name, index] of Object.entries(t)) t[name] = target(index);
  }
  for (const skin of json.skins ?? []) if (skin.inverseBindMatrices !== undefined) skin.inverseBindMatrices = plain(skin.inverseBindMatrices);
  for (const clip of json.animations ?? []) for (const s of clip.samplers) { s.input = plain(s.input); s.output = plain(s.output); }
  for (const img of json.images ?? []) img.bufferView = addView(viewBytes(img.bufferView));
  chunks.push(Buffer.alloc((4 - (length % 4)) % 4)); length += (4 - (length % 4)) % 4;
  Object.assign(json, { accessors, bufferViews: views, buffers: [{ byteLength: length }] });
  if (quantized) for (const list of ['extensionsUsed', 'extensionsRequired']) json[list] = [...new Set([...(json[list] ?? []), 'KHR_mesh_quantization'])];

  let text = Buffer.from(JSON.stringify(json));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + length, 8); head.writeUInt32LE(text.length, 12); head.writeUInt32LE(0x4e4f534a, 16);
  mid.writeUInt32LE(length, 0); mid.writeUInt32LE(0x004e4942, 4);
  const out = Buffer.concat([head, text, mid, ...chunks]);
  if (out.length < raw.length) fs.writeFileSync(file, out);
  console.log(`${path.basename(file)}: ${Math.round(raw.length / 1024)} KB -> ${Math.round(Math.min(raw.length, out.length) / 1024)} KB`);
}
files.forEach(shrink);
