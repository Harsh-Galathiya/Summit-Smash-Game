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
// cut: drop objects sliced by the right edge. The join with the reused strip follows the path where both
// pictures look most alike, so no bush, wall or cloud is cut by a straight or blurry line.
// clear: [x0, x1, y0, y1] areas that become open sky: cropped tree branches and clouds that would be sliced.
// whole: objects of the strip that must not be cut by the join.
// Complete clouds are painted back afterwards, behind the landmark.
const arenas = {
  palace: { line: 0.79, twin: true, clear: [[0, 0.205, 0.01, 0.165], [0.915, 1, 0.07, 0.165]] },
  'great-wall': { line: 0.785, twin: true, clear: [[0, 0.32, 0, 0.26], [0.945, 1, 0.19, 0.265]] },
  'taj-mahal': { line: 0.83, strip: 0.3, clear: [[0, 0.3, 0, 0.305], [0.3, 0.36, 0, 0.14], [0, 0.15, 0.3, 0.372], [0, 0.03, 0.372, 0.41], [0, 0.012, 0.4, 0.42], [0.17, 0.33, 0.33, 0.402], [0.765, 1, 0, 0.152], [0.943, 1, 0.31, 0.41]] },
  'liberty-harbor': { line: 0.77, strip: 0.44, cut: 0.93, whole: [[0, 0.112], [0.315, 0.53]], clear: [[0, 0.52, 0, 0.19], [0, 0.36, 0.18, 0.262], [0.081, 0.36, 0.25, 0.289], [0.0885, 0.36, 0.28, 0.296], [0.103, 0.36, 0.25, 0.32], [0.03, 0.0745, 0.24, 0.292], [0, 0.045, 0.262, 0.36], [0.834, 1, 0, 0.15], [0.9, 1, 0.24, 0.345], [0.84, 0.95, 0.345, 0.41]] },
  colosseum: { line: 0.71, strip: 0.44, cut: 0.94, clear: [[0, 0.42, 0, 0.32], [0.14, 0.42, 0.31, 0.342], [0.845, 1, 0.13, 0.27], [0.885, 0.95, 0.29, 0.385]] },
  'eiffel-tower': { line: 0.785, strip: 0.55, cut: 0.93, clear: [[0, 0.4, 0, 0.12], [0, 0.34, 0.12, 0.325], [0.103, 0.34, 0.27, 0.36], [0, 0.088, 0.3, 0.345], [0, 0.074, 0.31, 0.46], [0.79, 1, 0.12, 0.3], [0.81, 0.945, 0.33, 0.42]] },
};
// A complete cloud of the same painter for each kind of sky: [picture, x0, x1, y0, y1].
const cloudOf = { blue: ['colosseum', 0.64, 0.92, 0.005, 0.152], violet: ['great-wall', 0.515, 0.745, 0.02, 0.15] };
const blueSkies = ['liberty-harbor', 'colosseum'];
// Where the clouds float: middle and height as parts of the wide picture, size, mirrored.
const clouds = [[0.05, 0.36, 0.7, 0], [0.14, 0.2, 1.05, 1], [0.24, 0.42, 0.62, 0], [0.33, 0.12, 0.85, 0], [0.45, 0.3, 0.75, 1], [0.57, 0.09, 0.7, 0], [0.7, 0.2, 0.95, 1], [0.81, 0.4, 0.6, 0], [0.87, 0.1, 0.8, 0], [0.96, 0.28, 1, 1]];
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

function clearSky(data, w, h, areas, rows) {
  for (const [x0, x1, y0, y1] of areas) {
    const left = Math.round(x0 * w), right = Math.round(x1 * w), top = Math.round(y0 * h), bottom = Math.round(y1 * h);
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
      const i = (y * w + x) * 3;
      // Fade into the painted sky, so a lamp's glow is not cut by a straight edge.
      const edge = isSky(data[i], data[i + 1], data[i + 2]) ? Math.min(1, (bottom - y) / 5, x1 < 1 ? (right - x) / 5 : 1, x0 ? (x - left) / 5 : 1) : 1;
      for (let c = 0; c < 3; c++) data[i + c] += (rows[y][c] - data[i + c]) * edge;
    }
  }
}

/** The path from top to bottom where two pictures differ least. `a` and `b` give the pixel at (column, row). */
function quietPath(a, b, width, height) {
  const cost = new Float32Array(width * height), from = new Int8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let here = 0;
    for (let c = 0; c < 3; c++) here += Math.abs(a(x, y, c) - b(x, y, c)) + Math.abs(a(x + 1, y, c) - b(x + 1, y, c));
    if (!y) { cost[x] = here; continue; }
    let best = Infinity;
    for (const d of [0, -1, 1, -2, 2]) {
      if (x + d < 0 || x + d >= width) continue;
      const v = cost[(y - 1) * width + x + d] + Math.abs(d) * 4;
      if (v < best) { best = v; from[y * width + x] = d; }
    }
    cost[y * width + x] = best + here;
  }
  let x = 0;
  for (let i = 1; i < width; i++) if (cost[(height - 1) * width + i] < cost[(height - 1) * width + x]) x = i;
  const total = cost[(height - 1) * width + x], path = new Int32Array(height);
  for (let y = height - 1; y >= 0; y--) { path[y] = x; x += from[y * width + x]; }
  return { total, path };
}

const read = async (id) => {
  const { data, info } = await sharp(path.join(root, `assets/ui/locations/${id}.webp`)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
};

/** How a complete cloud differs from the sky behind it. */
async function cutCloud(kind) {
  const [id, x0, x1, y0, y1] = cloudOf[kind], { data, w, h } = await read(id);
  const left = Math.round(x0 * w), top = Math.round(y0 * h), cw = Math.round((x1 - x0) * w), ch = Math.round((y1 - y0) * h), light = new Float32Array(cw * ch * 3);
  for (let y = 0; y < ch; y++) {
    const l = ((top + y) * w + left) * 3, r = l + (cw - 1) * 3;
    for (let x = 0; x < cw; x++) {
      const i = l + x * 3, edge = Math.min(1, x / 12, (cw - 1 - x) / 12, y / 6, (ch - 1 - y) / 6);
      for (let c = 0; c < 3; c++) {
        const d = data[i + c] - (data[l + c] + (data[r + c] - data[l + c]) * (x / cw));
        light[(y * cw + x) * 3 + c] = (Math.abs(d) < 4 ? 0 : d) * edge;
      }
    }
  }
  return { light, cw, ch };
}

async function panorama(id, { line, strip = 0.5, twin, cut = 1, clear = [], whole = [] }) {
  const { data, w, h } = await read(id);
  const rows = skyRows(data, w, Math.round(h * 0.47));
  clearSky(data, w, h, clear, rows);
  const ext = Math.round(w * side), up = Math.round(h * sky), kept = Math.round(h * (line + below));
  const W = w + ext * 2, H = up + kept, out = Buffer.alloc(W * H * 3);
  const fold = (v, n) => { const m = ((v % (2 * n)) + 2 * n) % (2 * n); return m < n ? m : 2 * n - 1 - m; };
  const s = Math.round(w * strip), edge = Math.round(w * cut), overlap = Math.round(w * 0.13), begin = edge - overlap;
  // Try many places of the strip; the quietest join wins.
  let join = null, start = s;
  if (!twin) for (let at = Math.round(w * 0.16); at <= s; at += 6) {
    if (whole.some(([from, to]) => at > from * w && at - overlap < to * w)) continue;
    const found = quietPath((x, y, c) => data[(y * w + begin + x) * 3 + c], (x, y, c) => data[(y * w + fold(at - x, s)) * 3 + c], overlap - 1, kept);
    if (!join || found.total < join.total) { join = found; start = at; }
  }
  // Smooth out faint marks in open sky.
  for (let y = 0; y < Math.round(h * 0.43); y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 3, off = Math.abs(data[i] - rows[y][0]) + Math.abs(data[i + 1] - rows[y][1]) + Math.abs(data[i + 2] - rows[y][2]), calm = Math.max(0, Math.min(1, (42 - off) / 18));
    for (let c = 0; c < 3; c++) data[i + c] += (rows[y][c] - data[i + c]) * calm;
  }
  const slope = rows[0].map((v, c) => (v - rows[60][c]) / 60);
  const skyAt = (y, c) => Math.max(0, Math.min(255, y < 0 ? rows[0][c] + slope[c] * -y * 0.5 : rows[Math.min(y, rows.length - 1)][c]));
  for (let y = 0; y < H; y++) {
    const sy = y - up;
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      if (sy < 0) {
        // The sky above the painting continues its own gradient.
        for (let c = 0; c < 3; c++) out[o + c] = skyAt(sy, c);
        continue;
      }
      const px = x - ext;
      let a, b = 0, mix = 0;
      if (px < 0) a = fold(px, s);
      else if (twin) a = fold(px, w);
      else if (px < begin) a = px;
      else {
        a = Math.min(px, w - 1);
        b = fold(start - (px - begin), s);
        mix = Math.max(0, Math.min(1, (px - begin - join.path[sy] + 2) / 4));
      }
      // Blend the first rows into the added sky.
      const blend = Math.min(1, sy / 24);
      for (let c = 0; c < 3; c++) {
        const va = data[(sy * w + a) * 3 + c];
        const v = mix ? va + (data[(sy * w + b) * 3 + c] - va) * mix : va;
        out[o + c] = rows[0][c] + (v - rows[0][c]) * blend;
      }
    }
  }
  const { light, cw, ch } = await cutCloud(blueSkies.includes(id) ? 'blue' : 'violet');
  for (const [mx, my, size, mirrored] of clouds) {
    const wide = Math.round(cw * size), high = Math.round(ch * size), left = Math.round(mx * W - wide / 2), top = Math.round(my * (up + rows.length));
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
      const X = left + x, Y = top + y;
      if (X < 0 || X >= W || Y < 0 || Y >= up + rows.length) continue;
      const u = Math.min(cw - 2, (mirrored ? wide - 1 - x : x) / size), v = Math.min(ch - 2, y / size), i = Math.floor(u), k = Math.floor(v), fu = u - i, fv = v - k, o = (Y * W + X) * 3;
      // Only on open sky, so clouds pass behind towers and never lie on another cloud.
      let off = 0;
      for (let c = 0; c < 3; c++) off += Math.abs(out[o + c] - skyAt(Y - up, c));
      const show = Math.max(0, 1 - Math.max(0, off - 20) / 25);
      if (!show) continue;
      for (let c = 0; c < 3; c++) {
        const at = (a, b) => light[(b * cw + a) * 3 + c];
        const d = (at(i, k) * (1 - fu) + at(i + 1, k) * fu) * (1 - fv) + (at(i, k + 1) * (1 - fu) + at(i + 1, k + 1) * fu) * fv;
        out[o + c] = Math.max(0, Math.min(255, out[o + c] + d * show));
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
