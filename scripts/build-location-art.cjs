const assert = require('node:assert/strict');
const sharp = require('sharp');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const supplied = [
  ['palace', 'Colourful Indian Palace Landscape.webp'],
  ['great-wall', 'Sunset Great Wall Panorama.webp'],
  ['taj-mahal', 'Taj Mahal Sunset Reflection Garden.webp'],
  ['liberty-harbor', 'Cartoon Statue of Liberty Harbor Scene.webp'],
  ['colosseum', 'Colosseum Ruins Under Blue Skies.webp'],
  ['eiffel-tower', 'Parisian Sunset with the Eiffel Tower.webp'],
];
async function build() {
  const root = path.join(__dirname, '../assets/ui/locations');
  const assets = await Promise.all(supplied.map(async ([id, suppliedName]) => {
    const file = `${id}.webp`;
    const buffer = await fs.readFile(path.join(root, file));
    const { width, height, format } = await sharp(buffer).metadata();
    assert.equal(format, 'webp', `${file} is a WebP image`);
    assert.ok(width > 0 && height > 0, `${file} has valid dimensions`);
    // Optionally verify exact copies against the original supplied folder.
    if (process.argv[2]) assert.deepEqual(buffer, await fs.readFile(path.join(process.argv[2], suppliedName)), `${file} matches the supplied file`);
    return { id, file, suppliedName, width, height, bytes: buffer.length, sha256: crypto.createHash('sha256').update(buffer).digest('hex') };
  }));
  const manifest = { format: 'webp', reencoded: false, totalBytes: assets.reduce((sum, image) => sum + image.bytes, 0), assets };
  await fs.writeFile(path.join(root, 'locations-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(JSON.stringify(manifest, null, 2));
}
build().catch(error => { console.error(error); process.exitCode = 1; });
