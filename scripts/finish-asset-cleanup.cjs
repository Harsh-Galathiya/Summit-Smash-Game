const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const assetRoot = path.join(root, 'assets');
const slash = p => p.replaceAll('\\', '/');

// Retire generation of the old locations; all six current backgrounds are supplied WebPs.
const battlePath = path.join(root, 'scripts/build-battle-art.cjs');
let battle = fs.readFileSync(battlePath, 'utf8');
if (battle.includes('// HUD artwork')) {
  battle = battle.slice(0, battle.indexOf('// HUD artwork')) + battle.slice(battle.indexOf('fs.writeFileSync(path.join(output, "manifest.json")'));
  const poseStart = battle.indexOf('  // Pose the original');
  const poseEnd = battle.indexOf('  const rendered =');
  battle = battle.slice(0, poseStart) + battle.slice(poseEnd);
  battle = battle.replace('const anchors = {};', 'const anchors = {};\nconst pending = [];');
  battle = battle.replace('const file = `${name}${density === 1 ? "" : `@${density}x`}.png`;', 'const file = `${name}${density === 1 ? "" : `@${density}x`}.webp`;');
  battle = battle.replace('  fs.writeFileSync(path.join(output, file), png);\n', '');
  battle = battle.replace('  sharp(png).webp({ quality: 92, effort: 4 }).toFile(path.join(output, webpFile));', '  pending.push(sharp(png).webp({ quality: 92, effort: 4 }).toFile(path.join(output, webpFile)));');
  battle = battle.replace('fs.readFileSync(path.join(root, "assets/podium/cliff-rock-texture.png"))', '(await sharp(path.join(root, "assets/podium/cliff-rock-texture.webp")).png().toBuffer())');
  battle = battle.replace('fs.writeFileSync(path.join(output, "manifest.json")', 'await Promise.all(pending);\nfor (const item of manifest) item.bytes = fs.statSync(path.join(output, item.file)).size;\nfs.writeFileSync(path.join(output, "manifest.json")');
  const start = battle.indexOf('const root =');
  battle = battle.slice(0, start) + 'async function build() {\n' + battle.slice(start) + '\n}\nbuild().catch(error => { console.error(error); process.exitCode = 1; });\n';
  fs.writeFileSync(battlePath, battle);
}

const keep = new Set();
function add(file) {
  if (!file.startsWith(assetRoot + path.sep)) return;
  keep.add(file);
  // Metro chooses density siblings dynamically on Android.
  if (/\.(webp|png)$/.test(file)) for (const d of [2, 3]) {
    const sibling = file.replace(/\.(webp|png)$/, `@${d}x.$1`);
    if (fs.existsSync(sibling)) keep.add(sibling);
  }
}
for (const file of fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter(p => /\.(tsx?|js|json)$/.test(p))) {
  const full = path.join(root, 'src', file), code = fs.readFileSync(full, 'utf8');
  for (const m of code.matchAll(/(?:require\(|from\s+)["']([^"']*assets\/[^"']+)["']/g)) add(path.resolve(path.dirname(full), m[1]));
}
const app = JSON.stringify(require('../app.json'));
for (const m of app.matchAll(/\.\/assets\/[^"\s]+/g)) add(path.join(root, m[0]));
const runtime = new Set(keep);
const files = fs.readdirSync(assetRoot, { recursive: true }).filter(p => fs.statSync(path.join(assetRoot, p)).isFile());
// Retained authoring inputs are used by the rebuild scripts, never bundled as game textures.
for (const file of files) if (/[/\\]source[/\\].*\.webp$/.test(file) || slash(file) === 'podium/cliff-rock-texture.webp' || slash(file) === 'podium/characters/rival-motion.svg') add(path.join(assetRoot, file));
const reportPath = path.join(root, 'docs/asset-optimization.json');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
for (const file of files) {
  const full = path.resolve(assetRoot, file);
  if (!/\.(png|webp|jpg|jpeg|svg)$/.test(file) || keep.has(full)) continue;
  assert.ok(full.startsWith(assetRoot + path.sep));
  if (!report.removed.some(item => item.file === slash(file))) report.removed.push({ file: slash(file), bytes: fs.statSync(full).size, reason: 'No runtime or maintained build input references' });
  fs.unlinkSync(full);
}
const auditPath = path.join(root, 'docs/ui-asset-audit.json');
const audit = JSON.parse(fs.readFileSync(auditPath, 'utf8'));
audit.preserved = audit.preserved.filter(item => fs.existsSync(path.join(root, item.path)));
fs.writeFileSync(auditPath, JSON.stringify(audit, null, 2) + '\n');
const remaining = fs.readdirSync(assetRoot, { recursive: true }).filter(p => fs.statSync(path.join(assetRoot, p)).isFile());
report.afterBytes = remaining.reduce((sum, p) => sum + fs.statSync(path.join(assetRoot, p)).size, 0);
report.remainingPng = remaining.filter(p => p.endsWith('.png')).map(slash);
report.runtime = [...runtime].map(p => slash(path.relative(root, p)));
report.runtimeWebPBytes = [...runtime].filter(p => p.endsWith('.webp')).reduce((sum, p) => sum + fs.statSync(p).size, 0);
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ removedFiles: report.removed.length, beforeBytes: report.beforeBytes, afterBytes: report.afterBytes, remainingPng: report.remainingPng }, null, 2));
