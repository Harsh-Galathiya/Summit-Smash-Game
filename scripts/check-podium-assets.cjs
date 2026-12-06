const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { PNG } = require("pngjs");
const root = path.resolve(__dirname, "..");
const original = require("./podium-assets.json");
const pngSize = (p) => {
  const b = fs.readFileSync(p);
  assert.equal(
    b.subarray(0, 8).toString("hex"),
    "89504e470d0a1a0a",
    `Valid PNG: ${p}`,
  );
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};
const battleManifest = require("../assets/podium/battle/manifest.json");
assert.equal(battleManifest.length, 37);
for (const asset of battleManifest) {
  assert.deepEqual(pngSize(path.join(root, "assets/podium/battle", asset.file)), [asset.width, asset.height]);
  assert.ok(asset.width <= 2048 && asset.height <= 2048, "Battle textures fit conservative Android GPU limits");
}
const terrainRules = require("../src/game/podium/duel-terrain");
for (const [arena, profile] of [["global", "global"], ["dunes", "dunes"], ["pines", "pines"], ["palace", "global"], ["coast", "dunes"]]) {
  const b = fs.readFileSync(path.join(root, "assets/podium/battle", `terrain-${arena}.png`));
  const render = new (require("@resvg/resvg-js").Resvg)(`<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="950"><image href="data:image/png;base64,${b.toString("base64")}" width="1800" height="950"/></svg>`).render();
  const pixels = render.pixels, ground = terrainRules.create(profile);
  for (let x = 30; x < 3570; x += 60) {
    const y = Math.round((ground.height(x) - 300) / 2), px = x / 2;
    assert.ok(pixels[((y + 15) * 1800 + px) * 4 + 3] > 250, "Terrain below collision surface is opaque");
    assert.equal(pixels[((y - 20) * 1800 + px) * 4 + 3], 0, "Terrain above collision surface is transparent");
  }
}
const replacement = require("../assets/podium/battle/sources.json").rival;
assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(root, replacement.source))).digest("hex"), replacement.sha256, "Cached rival matches the supplied SVG source");
const anchors = require("../assets/podium/battle/foot-anchors.json");
for (const hero of ["chai", "rival"]) {
  assert.ok(anchors[hero] > 340 && anchors[hero] < 370, "Visible feet have a valid gameplay anchor");
}
console.log("PASS 37 cached battle images, source SVG provenance, foot anchors, GPU dimensions and all five collision-aligned terrain surfaces");
for (const [name, expected] of Object.entries(original)) {
  const p = path.join(root, "assets/podium", name);
  const actual = crypto
    .createHash("sha256")
    .update(fs.readFileSync(p))
    .digest("hex");
  assert.equal(actual, expected, `Original asset preserved: ${name}`);
}
assert.deepEqual(
  pngSize(path.join(root, "assets/podium/ui-kit/icons.png")),
  [1448, 1086],
);
assert.deepEqual(
  pngSize(path.join(root, "assets/podium/ui-kit/buttons.png")),
  [1254, 1254],
);
assert.deepEqual(
  pngSize(path.join(root, "assets/podium/ui-kit/panel.png")),
  [1448, 1086],
);
assert.deepEqual(
  pngSize(path.join(root, "assets/podium/ui-kit/wallet-badges.png")),
  [2172, 724],
);
console.log(
  `PASS ${Object.keys(original).length} original images preserved; icon, button, badge and panel atlas dimensions valid`,
);
let references = 0;
const sourceFiles = fs.readdirSync(path.join(root, "src"), { recursive: true, withFileTypes: true })
  .filter(file => file.isFile() && /\.(?:ts|tsx|js)$/.test(file.name));
for (const file of sourceFiles) {
  const filename = path.join(file.parentPath, file.name);
  const code = fs.readFileSync(filename, "utf8");
  for (const match of code.matchAll(
    /require\(["']([^"']*assets\/[^"']+)["']\)/g,
  )) {
    const resolved = path.resolve(path.dirname(filename), match[1]);
    assert.ok(
      fs.existsSync(resolved),
      `Bundled reference exists: ${match[1]}`,
    );
    if (match[1].endsWith(".webp")) {
      const b = fs.readFileSync(resolved);
      assert.equal(b.subarray(0, 4).toString(), "RIFF", `Valid WebP RIFF: ${match[1]}`);
      assert.equal(b.subarray(8, 12).toString(), "WEBP", `Valid WebP header: ${match[1]}`);
    }
    references++;
  }
}
assert.equal(
  fs.readFileSync(path.join(root, "assets/fonts/Baloo2.ttf")).readUInt32BE(0),
  0x00010000,
);
assert.ok(fs.existsSync(path.join(root, "assets/fonts/OFL.txt")));
const chars = require("../src/game/podium/characters.json");
for (const [hero, c] of Object.entries(chars))
  for (const part of Object.values(c.parts))
    for (const id of part.ids)
      assert.ok(
        c.pool[id]?.[0] && c.pool[id]?.[1],
        `Valid fighter vector: ${hero}/${id}`,
      );
console.log(
  `PASS ${references} static image/font references, both fighter vector sets, and font license`,
);
const mobile = require("../assets/podium/mobile/manifest.json");
assert.equal(mobile.length, 13, "Complete mobile artwork set");
let mobileBytes = 0;
for (const asset of mobile) {
  assert.equal(asset.files.length, 3, `Three densities: ${asset.name}`);
  asset.files.forEach((file, i) => {
    const filename = path.join(root, "assets/podium/mobile", file.file);
    assert.deepEqual(pngSize(filename), [file.width, file.height]);
    assert.equal(file.width, asset.files[0].width * (i + 1), "Consistent logical width");
    assert.equal(file.height, asset.files[0].height * (i + 1), "Consistent logical height");
    assert.equal(fs.statSync(filename).size, file.bytes, `Current export: ${file.file}`);
    mobileBytes += file.bytes;
  });
}
assert.ok(mobileBytes < 3 * 1024 * 1024, "Mobile UI exports stay below 3 MiB across all densities");
console.log(`PASS 13 mobile assets at 1x/2x/3x; ${(mobileBytes / 1024).toFixed(0)} KiB across all densities`);
for (const hero of ["chai", "rival"]) for (const outfit of ["royal", "jade", "midnight"]) {
  for (const density of [1, 2, 3]) {
    const filename = `${hero}-${outfit}${density === 1 ? "" : `@${density}x`}.png`;
    assert.deepEqual(pngSize(path.join(root, "assets/podium/outfits", filename)), [112 * density, 144 * density]);
  }
  assert.ok(fs.existsSync(path.join(root, "assets/podium/outfits", `${hero}-${outfit}.svg`)));
}
console.log("PASS six density-aware outfit previews and editable SVGs");
const skins = require("../assets/podium/ui-polish/manifest.json");
const tutorials = require("../assets/podium/ui-polish/tutorial-manifest.json");
assert.deepEqual(skins.map(asset => asset.name), ["button-gold", "panel-cream"]);
assert.equal(tutorials.length, 3);
let skinBytes = 0;
for (const asset of [...skins, ...tutorials]) {
  assert.equal(asset.files.length, asset.cap ? 27 : 3, `Complete density export: ${asset.name}`);
  for (const file of asset.files) {
    const filename = path.join(root, "assets/podium/ui-polish", file.file);
    assert.deepEqual(pngSize(filename), [file.width, file.height]);
    assert.equal(fs.statSync(filename).size, file.bytes);
    skinBytes += file.bytes;
  }
}
assert.ok(skinBytes < 2 * 1024 * 1024, "Generated UI exports stay below 2 MiB across all densities");
console.log(`PASS active PNG skins and tutorial illustrations, complete 1x/2x/3x exports (${Math.round(skinBytes / 1024)} KiB)`);
for (const name of ["rose-palace", "palm-coast"]) {
  const [w, h] = pngSize(path.join(root, "assets/podium/locations", `${name}.png`));
  assert.ok(w >= 1600 && Math.abs(w / h - 16 / 9) < .02, "Landscape location background");
}
console.log("PASS two landscape locations");
const finalUi = require("../assets/podium/ui-final/manifest.json");
const { Resvg } = require("@resvg/resvg-js");
assert.equal(finalUi.length, 8, "Every remaining UI asset is exported");
let finalBytes = 0;
for (const asset of finalUi) {
  assert.equal(asset.files.length, asset.cap ? 27 : 3);
  for (const file of asset.files) {
    const filename = path.join(root, "assets/podium/ui-final", file.file);
    assert.deepEqual(pngSize(filename), [file.width, file.height]);
    assert.equal(fs.statSync(filename).size, file.bytes);
    finalBytes += file.bytes;
  }
  const referenceFile = asset.files.find(f => f.file === `${asset.name}${asset.cap ? "-11" : ""}.png`);
  const b = fs.readFileSync(path.join(root, "assets/podium/ui-final", referenceFile.file));
  const [w, h] = [referenceFile.width, referenceFile.height];
  const render = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><image href="data:image/png;base64,${b.toString("base64")}" width="${w}" height="${h}"/></svg>`, { font: { loadSystemFonts: false } }).render();
  const pixels = render.pixels;
  const centerAlpha = pixels[(Math.floor(h / 2) * w + Math.floor(w / 2)) * 4 + 3];
  if (asset.name.startsWith("location-")) assert.equal(centerAlpha, 0, "Location frame leaves scenery visible");
  if (asset.name.includes("utility")) assert.ok(centerAlpha > 250, "Control center is opaque and readable");
}
assert.ok(finalBytes < 2 * 1024 * 1024, "Remaining PNG exports stay below 2 MiB across all densities");
console.log(`PASS eight final PNG assets, frame transparency, opaque controls and all densities (${Math.round(finalBytes / 1024)} KiB)`);
const config = JSON.parse(
  fs.readFileSync(path.join(root, "app.json"), "utf8"),
).expo;
for (const p of [
  config.icon,
  config.android.adaptiveIcon.foregroundImage,
  config.web.favicon,
  config.plugins.find(
    (p) => Array.isArray(p) && p[0] === "expo-splash-screen",
  )[1].image,
]) {
  assert.ok(
    fs.existsSync(path.resolve(root, p)),
    `Branding asset exists: ${p}`,
  );
  assert.ok(
    !p.includes("assets/images/") && !p.includes("assets/expo.icon"),
    "No starter assets in app branding",
  );
}
for (const p of [config.icon, config.android.adaptiveIcon.foregroundImage])
  assert.deepEqual(pngSize(path.resolve(root, p)), [1024, 1024]);
assert.equal(config.ios?.icon, undefined, "iOS inherits the game icon");
assert.deepEqual(pngSize(path.resolve(root, "assets/branding/launch-screen.png")), [1280, 720]);
console.log(
  "PASS game launcher branding, 1024px icons, favicon, and full-screen splash artwork",
);
console.log(
  "NOTE chai-trophy.png is archived intentionally: v10 replaces that lobby image with the arena icon.",
);
