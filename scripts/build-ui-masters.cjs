/**
 * Cuts the supplied sheets in art/ui-kit-v2 into the masters of assets/ui/source.
 * Run it before build-cartoon-ui.cjs, which exports the masters for the app (npm run build:ui does both).
 */
const path = require('node:path');
const fs = require('node:fs');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const out = path.join(root, 'assets/ui/source');
const sheets = {
  panels: 'Regal Purple Game UI Sprite Sheet-4', cards: 'Glossy Fantasy UI Panel Set-1', buttons: 'Glossy Cartoon Button UI Asset Sheet',
  bars: 'Glossy Cartoon Game UI Assets', symbols: 'Glossy Purple and Gold Icon Button Set', icons: 'Glossy Cartoon Game Icon Set',
  rewards: 'Glossy Cartoon Game Icon Collection', specials: 'Glossy Special Ball Icon Set',
};
const open = {};
async function sheet(name) {
  return open[name] ??= await sharp(path.join(root, 'art/ui-kit-v2', sheets[name] + '.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    .then(({ data, info }) => ({ data, w: info.width, h: info.height }));
}
const blank = (w, h) => ({ data: Buffer.alloc(w * h * 4), w, h });
async function crop(name, [x, y, w, h]) {
  const from = await sheet(name), to = blank(w, h);
  for (let r = 0; r < h; r++) from.data.copy(to.data, r * w * 4, ((y + r) * from.w + x) * 4, ((y + r) * from.w + x + w) * 4);
  // The sheets are very slightly see-through everywhere, which would show lines where two pieces meet.
  for (let p = 3; p < to.data.length; p += 4) if (to.data[p] > 235) to.data[p] = 255;
  return to;
}
const image = ({ data, w, h }) => sharp(data, { raw: { width: w, height: h, channels: 4 } });
const save = async (name, art) => image(art).webp({ lossless: true, effort: 5 }).toFile(path.join(out, name + '.webp'));

/**
 * Rebuilds a stretchable frame from its four corners and one clean column and row (`x`, `y`),
 * so ribbons, crowns and symbols in the middle of a side are never stretched.
 */
async function frame(art, { cap, x = cap + 2, y = cap + 2, mid = 24, tall = mid, mirror = false }) {
  const w = cap * 2 + mid, h = cap * 2 + tall, to = blank(w, h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
    const sx = c < cap ? c : c < cap + mid ? x : art.w - (w - c);
    let sy = r < cap ? r : r < cap + tall ? y : art.h - (h - r);
    if (mirror && r >= cap + tall) sy = h - 1 - r;
    art.data.copy(to.data, (r * w + c) * 4, (sy * art.w + sx) * 4, (sy * art.w + sx) * 4 + 4);
  }
  return to;
}

/** Marks every pixel reachable from the seeds through pixels that pass `test`. */
function flood({ data, w, h }, seeds, test) {
  const mark = new Uint8Array(w * h), stack = [];
  const push = (p) => { if (!mark[p] && test(data[p * 4], data[p * 4 + 1], data[p * 4 + 2], data[p * 4 + 3], p)) { mark[p] = 1; stack.push(p); } };
  seeds.forEach(([x, y]) => push(y * w + x));
  while (stack.length) {
    const p = stack.pop(), x = p % w;
    if (x) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (p >= w) push(p - w);
    if (p < w * (h - 1)) push(p + w);
  }
  return mark;
}
/** Clears the marked pixels, one pixel further than marked, with a soft edge. */
function clear(art, mark) {
  const { data, w, h } = art, wide = new Uint8Array(mark);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x;
    if (mark[p - 1] || mark[p + 1] || mark[p - w] || mark[p + w]) wide[p] = 1;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let kept = 0, count = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a >= 0 && y + b >= 0 && x + a < w && y + b < h) { count++; kept += 1 - wide[(y + b) * w + x + a]; }
    const p = y * w + x;
    data[p * 4 + 3] = wide[p] ? 0 : Math.round(data[p * 4 + 3] * kept / count);
  }
  return art;
}
const cream = (r, g, b, a) => a > 100 && r > 150 && b > 88 && r - b < 128 && r > b + 8 && g > r * 0.68;
const paleCream = (r, g, b, a) => a > 100 && r > 170 && b > 118 && r - b < 110;

/** Lifts an object out of its cream tile. `holes` are points of background inside the object. */
async function lift(name, sheetName, [x, y, w, h], { inset = 36, round = 56, test = cream, holes = [], edge = {}, solid = 1, speck = 160 } = {}) {
  const l = edge.left ?? inset, t = edge.top ?? inset, r = edge.right ?? inset, b = edge.bottom ?? inset;
  const art = await crop(sheetName, [x + l, y + t, w - l - r, h - t - b]);
  const rim = new Uint8Array(art.w * art.h);
  // The window of the tile has round corners; what lies outside belongs to its gold border.
  for (let v = 0; v < art.h; v++) for (let u = 0; u < art.w; u++) {
    const dx = Math.max(round - u, u - (art.w - 1 - round), 0), dy = Math.max(round - v, v - (art.h - 1 - round), 0);
    const depth = Math.min(round - Math.hypot(dx, dy), u, v, art.w - 1 - u, art.h - 1 - v);
    if (depth < 0) art.data[(v * art.w + u) * 4 + 3] = 0;
    if (depth < 14) rim[v * art.w + u] = 1;
  }
  // Below `solid` the object fills its tile, so there is no background to find.
  const background = (red, green, blue, alpha, p) => !alpha || p < solid * art.w * art.h && ( test(red, green, blue, alpha) || (rim[p] && red > 105 && red - blue > 35 && green > blue));
  const seeds = holes.map(([hx, hy]) => [Math.round(hx * w) - l, Math.round(hy * h) - t]);
  for (let i = 0; i < art.w; i++) seeds.push([i, 0], [i, art.h - 1]);
  for (let i = 0; i < art.h; i++) seeds.push([0, i], [art.w - 1, i]);
  clear(art, flood(art, seeds, background));
  // Specks of the tile that are left over are smaller than any part of an object.
  const seen = new Uint8Array(art.w * art.h);
  for (let p = 0; p < seen.length; p++) {
    if (seen[p] || !art.data[p * 4 + 3]) continue;
    const part = flood(art, [[p % art.w, Math.floor(p / art.w)]], (_r, _g, _b, a) => a > 0);
    let size = 0;
    part.forEach((on, i) => { if (on) { seen[i] = 1; size++; } });
    if (size < speck) part.forEach((on, i) => { if (on) art.data[i * 4 + 3] = 0; });
  }
  await save(name, art);
}

async function run() {
  fs.mkdirSync(out, { recursive: true });
  // Panels and frames.
  await save('panel-cream', await frame(await crop('panels', [30, 15, 555, 260]), { cap: 84 }));
  await save('panel-purple', await frame(await crop('cards', [521, 42, 540, 186]), { cap: 72 }));
  await save('reward-today', await frame(await crop('cards', [45, 641, 457, 288]), { cap: 72, x: 70, y: 150 }));
  await save('reward-claimed', await frame(await crop('cards', [579, 641, 458, 288]), { cap: 72, x: 70, y: 150 }));
  await save('reward-finale', await frame(await crop('cards', [1119, 569, 301, 354]), { cap: 70, x: 69, y: 90, mirror: true }));
  const card = await frame(await crop('cards', [575, 259, 231, 274]), { cap: 80 });
  clear(card, flood(card, [[card.w >> 1, card.h >> 1]], paleCream));
  await save('frame-card', card);
  // The supplied selected card has loose sparkles that cannot be stretched, so the same frame shines instead.
  await image(card).modulate({ brightness: 1.16, saturation: 1.12 }).webp({ lossless: true }).toFile(path.join(out, 'frame-selected.webp'));
  // Title ribbon: tails, stretchable band, and the crown that sits on its middle.
  await save('ribbon-left', await crop('panels', [605, 370, 230, 157]));
  await save('ribbon-band', await crop('panels', [832, 370, 4, 157]));
  await save('ribbon-right', await crop('panels', [1246, 370, 254, 157]));
  await save('ribbon-crown', await crop('panels', [836, 260, 410, 267]));
  // Buttons.
  await save('button-gold', await frame(await crop('buttons', [17, 18, 831, 194]), { cap: 90, x: 400, y: 97, tall: 14 }));
  for (const [name, box] of [['button-gold-pressed', [16, 229, 828, 158]], ['button-blue', [17, 400, 828, 151]], ['button-green', [16, 559, 829, 150]], ['button-red', [16, 719, 829, 145]], ['button-gray', [16, 868, 832, 144]]]) {
    const cap = Math.round(box[3] * 26 / 56);
    await save(name, await frame(await crop('buttons', box), { cap, x: 400, y: box[3] >> 1, tall: box[3] - cap * 2 }));
  }
  await save('tile-gold', await frame(await crop('buttons', [878, 586, 207, 201]), { cap: 72 }));
  await save('tile-gold-pressed', await frame(await crop('buttons', [1103, 586, 204, 201]), { cap: 72 }));
  const utility = await frame(await crop('symbols', [1333, 37, 406, 405]), { cap: 124, x: 122, y: 126 });
  await save('utility', utility);
  await image(utility).modulate({ brightness: 0.86 }).webp({ lossless: true }).toFile(path.join(out, 'utility-pressed.webp'));
  await image(utility).modulate({ saturation: 0.12, brightness: 0.92 }).webp({ lossless: true }).toFile(path.join(out, 'utility-disabled.webp'));
  // Bars, switches and the stage.
  const pill = await frame(await crop('bars', [98, 24, 1576, 181]), { cap: 88, x: 700, y: 90, tall: 5 });
  await save('progress-track', pill);
  await save('wallet', pill);
  for (const [name, y, main] of [['progress-fill', 222, 1], ['progress-fill-red', 411, 0]]) {
    // Only the coloured bar: the track already has the gold border.
    const art = await crop('bars', [96, y, 1581, 172]);
    const inside = (x, r) => { const p = (r * art.w + x) * 4, d = art.data; return main ? d[p + 1] > d[p] + 50 : d[p] > d[p + 1] + 110; };
    let top = art.h >> 1, bottom = top, left = art.w >> 1, right = left;
    while (inside(art.w >> 1, top - 1)) top--;
    while (inside(art.w >> 1, bottom + 1)) bottom++;
    while (inside(left - 1, 100)) left--;
    while (inside(right + 1, 100)) right++;
    const h = bottom - top + 1, bar = await crop('bars', [96 + left + 5, y + top + 4, right - left - 9, h - 8]);
    const shape = await sharp(Buffer.from(`<svg width="${bar.w}" height="${bar.h}"><rect width="${bar.w}" height="${bar.h}" rx="${bar.h / 2}"/></svg>`)).ensureAlpha().raw().toBuffer();
    for (let p = 3; p < shape.length; p += 4) bar.data[p] = Math.min(bar.data[p], shape[p]);
    const cap = Math.floor((bar.h - 4) / 2);
    await save(name, await frame(bar, { cap, x: 700, y: bar.h >> 1, tall: bar.h - cap * 2 }));
  }
  await save('toggle-on', await crop('bars', [62, 622, 417, 227]));
  await save('toggle-off', await crop('bars', [510, 622, 415, 227]));
  await save('platform', await crop('bars', [963, 604, 747, 265]));
  // Symbols for buttons.
  const symbol = { test: (r, g, b, a) => a > 100 && r > 175 && b > 122, inset: 48, round: 60 };
  const at = (col, row) => [[35, 466, 900, 1333][col], [37, 461][row], 405, row ? 398 : 404];
  await lift('icon-back', 'symbols', at(0, 0), symbol);
  await lift('icon-close', 'symbols', at(1, 0), symbol);
  await lift('icon-check', 'symbols', at(2, 0), symbol);
  await lift('icon-chevron', 'symbols', at(3, 0), symbol);
  await lift('icon-pause', 'symbols', at(0, 1), symbol);
  await lift('icon-replay', 'symbols', at(1, 1), symbol);
  await lift('icon-settings', 'symbols', at(2, 1), { ...symbol, holes: [[0.5, 0.5]] });
  await lift('icon-help', 'symbols', at(3, 1), symbol);
  // Colour icons.
  await lift('icon-battle', 'icons', [27, 111, 366, 395]);
  await lift('icon-fighters', 'icons', [397, 111, 368, 395]);
  await lift('icon-arenas', 'icons', [768, 111, 367, 395], { edge: { left: 30, right: 30, bottom: 50 }, round: 30, solid: 0.8 });
  await lift('icon-shop', 'icons', [1139, 111, 371, 395], { inset: 36, edge: { left: 32, right: 32 } });
  await lift('icon-home', 'icons', [131, 527, 404, 395]);
  await lift('icon-lock', 'icons', [563, 527, 401, 396], { holes: [[0.5, 0.33]] });
  await lift('icon-wind', 'icons', [993, 527, 408, 395]);
  // Rewards.
  await lift('coin', 'rewards', [9, 12, 430, 420], { inset: 44 });
  await lift('coin-stack', 'rewards', [451, 12, 432, 420], { inset: 44 });
  await lift('diamond', 'rewards', [894, 12, 432, 420], { inset: 44 });
  await lift('diamond-stack', 'rewards', [1338, 12, 430, 420], { inset: 44 });
  await lift('chest', 'rewards', [154, 450, 472, 429], { inset: 44 });
  await lift('gift', 'rewards', [651, 450, 467, 429], { inset: 44 });
  await lift('trophy', 'rewards', [1143, 450, 478, 429], { inset: 44 });
  // Trick throws.
  await lift('special-giant', 'specials', [16, 17, 691, 690], { inset: 60, round: 100, speck: 420, edge: { left: 54 } });
  await lift('special-bouncy', 'specials', [738, 17, 692, 690], { inset: 60, round: 100, speck: 420 });
  await lift('special-dizzy', 'specials', [1462, 17, 692, 690], { inset: 60, round: 100, speck: 420, edge: { top: 58 }, holes: [[0.62, 0.27], [0.65, 0.29]] });
  console.log('Cut the masters from ' + Object.keys(sheets).length + ' sheets.');
}
run().catch((error) => { console.error(error); process.exitCode = 1; });
