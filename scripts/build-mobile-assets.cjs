// Prepare density-aware mobile exports from the original artwork. Originals stay intact.
const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");
const sharp = require("sharp");
const root = path.resolve(__dirname, "..");
const output = path.join(root, "assets/podium/mobile");
fs.mkdirSync(output, { recursive: true });
const options = { font: { loadSystemFonts: false } };
const manifest = [];
function prepare(source, name, logicalWidth, cell, square = false) {
  const input = fs.readFileSync(path.join(root, "assets/podium", source));
  const width = input.readUInt32BE(16), height = input.readUInt32BE(20);
  const data = `data:image/png;base64,${input.toString("base64")}`;
  const region = cell || { x: 0, y: 0, width, height };
  const wrap = (viewBox, w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox}"><image href="${data}" width="${width}" height="${height}"/></svg>`;
  const scan = new Resvg(wrap(`${region.x} ${region.y} ${region.width} ${region.height}`, region.width, region.height), options).render();
  const pixels = scan.pixels;
  let left = scan.width, top = scan.height, right = 0, bottom = 0;
  for (let y = 0; y < scan.height; y++) for (let x = 0; x < scan.width; x++) {
    if (pixels[(y * scan.width + x) * 4 + 3] > 24) {
      left = Math.min(left, x); top = Math.min(top, y);
      right = Math.max(right, x); bottom = Math.max(bottom, y);
    }
  }
  const cropWidth = right - left + 1, cropHeight = bottom - top + 1;
  const edge = square ? Math.max(cropWidth, cropHeight) * 1.08 : cropWidth * 1.02;
  const cropH = square ? edge : cropHeight * 1.02;
  const x = region.x + left - (edge - cropWidth) / 2;
  const y = region.y + top - (cropH - cropHeight) / 2;
  const logicalHeight = Math.round(logicalWidth * cropH / edge);
  const files = [];
  for (const density of [1, 2, 3]) {
    const file = `${name}${density === 1 ? "" : `@${density}x`}.png`;
    const webpFile = `${name}${density === 1 ? "" : `@${density}x`}.webp`;
    const png = new Resvg(wrap(`${x} ${y} ${edge} ${cropH}`, logicalWidth * density, logicalHeight * density), options).render().asPng();
    fs.writeFileSync(path.join(output, file), png);
    sharp(png).webp({ lossless: true, effort: 4 }).toFile(path.join(output, webpFile));
    files.push({ file, width: logicalWidth * density, height: logicalHeight * density, bytes: png.length });
  }
  manifest.push({ name, source, files });
}
const icons = ["battle", "fighters", "arenas", "settings", "pause", "back", "close", "replay", "home", "help", "gift"];
icons.forEach((name, index) => {
  const i = name === "gift" ? 11 : index;
  prepare("ui-kit/icons.png", `icon-${name}`, 48, { x: (i % 4) * 362, y: Math.floor(i / 4) * 362, width: 362, height: 362 }, true);
});
["coin", "gem"].forEach((name, i) => prepare("ui-kit/wallet-badges.png", `badge-${name}`, 40, { x: i * 724, y: 0, width: 724, height: 724 }, true));
fs.writeFileSync(path.join(output, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
const bytes = manifest.flatMap(a => a.files).reduce((sum, f) => sum + f.bytes, 0);
console.log(`Built ${manifest.length} cropped mobile assets at 1x/2x/3x (${(bytes / 1024).toFixed(0)} KiB total).`);
