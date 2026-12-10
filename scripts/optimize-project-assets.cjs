// One-time migration: preserve decoded source artwork, then retire PNG duplicates.
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const assetRoot = path.join(root, 'assets');
const nativePng = new Set(['branding/icon.png', 'branding/adaptive-foreground.png', 'branding/splash-mark.png', 'branding/favicon.png']);
const slash = p => p.replaceAll('\\', '/');
async function visibleHash(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // RGB under fully transparent pixels is not visible artwork.
  for (let i = 0; i < data.length; i += 4) if (!data[i + 3]) data.fill(0, i, i + 3);
  return { width: info.width, height: info.height, hash: crypto.createHash('sha256').update(data).digest('hex') };
}
async function main() {
  const files = (await fs.readdir(assetRoot, { recursive: true })).map(slash);
  const before = await Promise.all(files.map(async file => ({ file, stat: await fs.stat(path.join(assetRoot, file)) })));
  const reportPath = path.join(root, 'docs/asset-optimization.json');
  let report;
  try { report = JSON.parse(await fs.readFile(reportPath, 'utf8')); } catch { report = { beforeBytes: before.filter(x => x.stat.isFile()).reduce((sum, x) => sum + x.stat.size, 0), converted: [], removed: [], nativePng: [...nativePng] }; }
  for (const { file, stat } of before) {
    if (!stat.isFile() || !file.endsWith('.png') || nativePng.has(file)) continue;
    const input = path.join(assetRoot, file), output = input.replace(/\.png$/, '.webp');
    const sourceMaster = file.includes('/source/') || file === 'podium/cliff-rock-texture.png';
    let exists = true;
    try { await fs.access(output); } catch { exists = false; }
    if (!exists || sourceMaster) {
      await sharp(input).webp({ lossless: true, effort: 6 }).toFile(output);
      assert.deepEqual(await visibleHash(input), await visibleHash(output), `Lossless source: ${file}`);
      report.converted.push({ from: file, to: slash(path.relative(assetRoot, output)), lossless: true });
    } else {
      const a = await sharp(input).metadata(), b = await sharp(output).metadata();
      assert.equal(a.width, b.width, file); assert.equal(a.height, b.height, file);
    }
    // Every removal is a single verified file beneath the named asset directory.
    assert.ok(input.startsWith(assetRoot + path.sep));
    await fs.unlink(input);
    report.removed.push({ file, bytes: stat.size, reason: sourceMaster ? 'Losslessly converted source' : 'Final WebP already present' });
  }
  const auditPath = path.join(root, 'docs/ui-asset-audit.json');
  const audit = JSON.parse(await fs.readFile(auditPath, 'utf8'));
  audit.preserved = audit.preserved.filter(item => !report.removed.some(x => item.path === 'assets/' + x.file));
  await fs.writeFile(auditPath, JSON.stringify(audit, null, 2) + '\n');
  const uiPath = path.join(assetRoot, 'ui/manifest.json');
  const ui = JSON.parse(await fs.readFile(uiPath, 'utf8'));
  for (const item of ui) item.source = item.source.replace(/\.png$/, '.webp');
  await fs.writeFile(uiPath, JSON.stringify(ui, null, 2) + '\n');
  await fs.writeFile(path.join(root, 'docs/asset-optimization.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(`Converted ${report.converted.length} sources losslessly; removed ${report.removed.length} PNG duplicates. Native PNG exceptions: ${nativePng.size}.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
