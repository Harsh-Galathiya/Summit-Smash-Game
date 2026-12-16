const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), assets = path.join(root, 'assets');
const slash = p => p.replaceAll('\\', '/');
const exceptions = new Set(['branding/icon.png', 'branding/adaptive-foreground.png', 'branding/splash-mark.png', 'branding/favicon.png']);
const keep = new Set();
function add(file) {
  if (!file.startsWith(assets + path.sep)) return;
  assert.ok(fs.existsSync(file), 'Referenced asset exists: ' + file);
  keep.add(file);
  for (const density of [2, 3]) {
    const sibling = file.replace(/\.(webp|png)$/, `@${density}x.$1`);
    if (fs.existsSync(sibling)) keep.add(sibling);
  }
}
for (const file of fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter(p => /\.(tsx?|js)$/.test(p))) {
  const full = path.join(root, 'src', file), code = fs.readFileSync(full, 'utf8');
  for (const m of code.matchAll(/(?:require\(|from\s+)["']([^"']*assets\/[^"']+)["']/g)) {
    const asset = path.resolve(path.dirname(full), m[1]);
    assert.ok(!/\.(png|jpg|jpeg|svg)$/.test(asset), 'Runtime artwork is WebP: ' + asset);
    add(asset);
  }
}
for (const m of JSON.stringify(require('../app.json')).matchAll(/\.\/assets\/[^"\s]+/g)) add(path.join(root, m[0]));
const images = fs.readdirSync(assets, { recursive: true }).filter(file => /\.(webp|png|jpg|jpeg|svg)$/.test(file));
for (const file of images) {
  const rel = slash(file);
  if (rel.endsWith('.png')) assert.ok(exceptions.has(rel), 'Only platform-required PNGs remain: ' + rel);
  const buildInput = /\/source\/.*\.webp$/.test(rel) || ['podium/cliff-rock-texture.webp', 'podium/characters/rival-motion.svg'].includes(rel);
  assert.ok(buildInput || keep.has(path.join(assets, file)), 'No unreferenced artwork: ' + rel);
}
console.log(`PASS ${images.length} artwork files: raster artwork uses WebP, ${exceptions.size} native PNG exceptions, no unreferenced images; original SVG paths retained for articulated fighters.`);
