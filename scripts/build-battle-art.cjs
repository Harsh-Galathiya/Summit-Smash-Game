// Rasterize the existing vectors and exact collision terrain once, not on every frame.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { Resvg } = require("@resvg/resvg-js");
const sharp = require("sharp");
const root = path.resolve(__dirname, "..");
const output = path.join(root, "assets/podium/battle");
fs.mkdirSync(output, { recursive: true });
const characters = require("../src/game/podium/characters.json");
const terrain = require("../src/game/podium/duel-terrain");
const options = { font: { loadSystemFonts: false } };
const manifest = [];
const anchors = {};
const replacementPath = "assets/podium/characters/rival-motion.svg";
const replacement = fs.readFileSync(path.join(root, replacementPath), "utf8");
const replacementBody = replacement.replace(/^\s*<svg\b[^>]*>/, "").replace(/<\/svg>\s*$/, "");
const replacementMasks = [...replacement.matchAll(/<mask\b[\s\S]*?<\/mask>/g)].map(m => m[0]).join("");
const replacementGroups = [...replacement.matchAll(/<g\b[\s\S]*?<\/g>/g)].map(m => m[0]);
if (replacementGroups.length !== 6) throw new Error("Expected six body groups in the supplied rival SVG");
function save(name, svg, width, height, density = 1) {
  const file = `${name}${density === 1 ? "" : `@${density}x`}.png`;
  const webpFile = `${name}${density === 1 ? "" : `@${density}x`}.webp`;
  const png = new Resvg(svg, { ...options, fitTo: { mode: "width", value: width * density } }).render().asPng();
  fs.writeFileSync(path.join(output, file), png);
  sharp(png).webp({ quality: 92, effort: 4 }).toFile(path.join(output, webpFile));
  manifest.push({ file, width: width * density, height: height * density, bytes: png.length });
}
for (const [hero, c] of Object.entries(characters)) {
  const names = ["pelvis", "legL", "legR", "filler", "torso", "head", "armL", "armR"];
  const defs = Object.entries(c.parts).map(([name, p]) => p.m ? `<clipPath id="${name}"><path d="${p.m}"/></clipPath>` : "").join("");
  const parts = names.map(name => {
    if (name === "filler") return c.filler ? `<path d="${c.filler[0]}" fill="${c.filler[1]}"/>` : "";
    const p = c.parts[name]; if (!p) return "";
    const patch = hero === "rival" && name === "legL" ? '<path d="M400.8 1039.7L471.3 1060C470 1120 463 1190 466.8 1250.8L406.7 1238C402 1170 397 1100 400.8 1039.7Z" fill="#40537B"/>' : "";
    return `<g ${p.m ? `clip-path="url(#${name})"` : ""}>${patch}${p.ids.map(i => c.pool[i] ? `<path d="${c.pool[i][0]}" fill="${c.pool[i][1]}"/>` : "").join("")}</g>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="370" viewBox="70 -65 1050 1500">${hero === "rival" ? replacementBody : `<defs>${defs}</defs>${parts.join("")}`}</svg>`;
  for (const d of [1, 2, 3]) save(`fighter-${hero}`, svg, 260, 370, d);
  // Pose the original separated vector layers for the title screen.
  const poseParts = hero === "rival"
    ? Object.fromEntries(["legL", "legR", "armL", "armR", "torso", "head"].map((name, i) => [name, replacementGroups[i]]))
    : Object.fromEntries(names.map((name, i) => [name, parts[i]]));
  const turn = (name, degrees, [x, y]) =>
    `<g transform="rotate(${degrees} ${x} ${y})">${poseParts[name]}</g>`;
  const pose = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="370" viewBox="35 -65 1300 1500">
    <defs>${hero === "rival" ? replacementMasks : defs}</defs>
    ${poseParts.pelvis ?? ""}${turn("legL", 5, c.leg.L.H)}${turn("legR", -7, c.leg.R.H)}${poseParts.filler ?? ""}
    <g transform="translate(0 24) rotate(7 ${c.waist.join(" ")})">
      ${poseParts.torso}${turn("head", -5, c.neck)}
      ${turn("armL", -129, c.arm.L.J[0])}${turn("armR", -113, c.arm.R.J[0])}
    </g>
  </svg>`;
  for (const density of [1, 2]) save(`splash-guard-${hero}`, pose, 320, 370, density);
  const rendered = new Resvg(svg, options).render();
  const pixels = rendered.pixels;
  let foot = 0;
  for (let y = 0; y < 370; y++) for (let x = 0; x < 260; x++) {
    if (pixels[(y * 260 + x) * 4 + 3] > 127) foot = y + 1;
  }
  anchors[hero] = foot;
  const head = hero === "rival" ? `${replacementMasks}${replacementGroups[5]}` : c.parts.head.ids.map(i => `<path d="${c.pool[i][0]}" fill="${c.pool[i][1]}"/>`).join("");
  const avatar = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="${hero === "rival" ? "365 15 330 350" : "395 60 250 250"}">${head}</svg>`;
  for (const d of [1, 2, 3]) save(`avatar-${hero}`, avatar, 96, 96, d);
}
const rock = fs.readFileSync(path.join(root, "assets/podium/cliff-rock-texture.png")).toString("base64");
const scenes = [
  ["global", "global", "#ca9367", "#77503f", "#f4d0a0"],
  ["dunes", "dunes", "#dda762", "#9b634d", "#ffe1a0"],
  ["pines", "pines", "#91a873", "#78604e", "#dbe3b0"],
  ["palace", "global", "#e5a16f", "#9c5f69", "#ffe0b1"],
  ["coast", "dunes", "#e9b56f", "#9b634d", "#ffe6b2"],
];
for (const [id, profile, ground, earth, edge] of scenes) {
  const t = terrain.create(profile);
  const surface = Array.from({ length: 721 }, (_, i) => [i * 5, t.height(i * 5)]);
  const boundary = surface.map(([x, y]) => `${x},${y}`).join(" ");
  const land = `M0 2200 ${surface.map(([x, y]) => `L${x} ${y}`).join(" ")} L3600 2200Z`;
  const shifted = (depth) => surface.map(([x, y]) => `${x},${y + depth}`).join(" ");
  const joints = surface.filter((_, i) => i % 11 === 3).map(([x, y]) =>
    `<path d="M${x} ${y + 3} l-9 21 5 10" />`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="950" viewBox="0 300 3600 1900">
    <defs><clipPath id="land"><path d="${land}"/></clipPath>
    <linearGradient id="depth" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="#2b192f" stop-opacity="0"/><stop offset=".5" stop-color="#2b192f" stop-opacity=".64"/></linearGradient></defs>
    <g clip-path="url(#land)">
      <path d="${land}" fill="${earth}"/>
      <g opacity=".48"><image href="data:image/png;base64,${rock}" x="0" y="300" width="1800" height="1000" preserveAspectRatio="none"/><image href="data:image/png;base64,${rock}" x="1800" y="300" width="1800" height="1000" preserveAspectRatio="none"/></g>
      <path d="${land}" fill="url(#depth)"/>
      <polyline points="${shifted(35)}" stroke="#45283a" stroke-opacity=".5" stroke-width="13" fill="none"/>
      <polyline points="${shifted(13)}" stroke="${ground}" stroke-width="38" fill="none"/>
      <polyline points="${shifted(23)}" stroke="#513047" stroke-opacity=".25" stroke-width="7" fill="none"/>
      <g stroke="#513047" stroke-opacity=".44" stroke-width="3" fill="none">${joints}</g>
      <polyline points="${boundary}" stroke="${edge}" stroke-width="9" fill="none"/>
    </g></svg>`;
  save(`terrain-${id}`, svg, 1800, 950);
}
const cup = '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="-24 -24 48 48"><path d="M-20 -17H17L12 17Q0 24 -14 17Z" fill="#fff0cd" stroke="#79503c" stroke-width="4"/><path d="M17 -10C38 -17 37 18 13 10" fill="none" stroke="#fff0cd" stroke-width="7"/></svg>';
for (const d of [1, 2, 3]) save("cup", cup, 48, 48, d);

// Bake the menu's original UI art into single textures for the battle HUD.
function uiImage(file, x, y, width, height) {
  const bytes = fs.readFileSync(path.join(root, "assets/podium", file));
  return `<image href="data:image/png;base64,${bytes.toString("base64")}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none"/>`;
}
function hudTexture(name, width, height, artwork) {
  save(name, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${artwork}</svg>`, width, height);
}
function menuSkin(name, kind, width, height) {
  const columns = [24, width - 48, 24];
  const rows = [24, height - 48, 24];
  const artwork = rows.flatMap((h, row) => columns.map((w, col) => {
    const x = columns.slice(0, col).reduce((sum, size) => sum + size, 0);
    const y = rows.slice(0, row).reduce((sum, size) => sum + size, 0);
    return uiImage(`ui-polish/${kind}-${row}${col}@2x.png`, x, y, w, h);
  })).join("");
  hudTexture(name, width, height, artwork);
}
for (const [name, accent] of [["player", "#92cf9b"], ["cpu", "#e59b82"]]) {
  hudTexture(`hud-${name}`, 540, 100,
    uiImage("ui-final/status-frame@3x.png", 0, 0, 540, 100) +
    `<path d="M31 47l6 5-6 5-6-5z M509 47l6 5-6 5-6-5z" fill="${accent}"/>`);
}
hudTexture("hud-turn", 300, 100, uiImage("ui-final/status-frame@2x.png", 0, 0, 300, 100));
menuSkin("hud-adjust", "panel-cream", 240, 96);
menuSkin("hud-throw", "button-gold", 170, 96);
hudTexture("pause-crest", 112, 80, `
  <path d="M6 28L31 22H81L106 28L98 41L106 54L79 57H33L6 54L14 41Z" fill="#a45d47" stroke="#64374a" stroke-width="3"/>
  <path d="M7 28L32 24L29 43L14 41ZM105 28L80 24L83 43L98 41Z" fill="#e3a760"/>
  <path d="M56 4L83 16L86 43L75 62L56 75L37 62L26 43L29 16Z" fill="#4c2c48" stroke="#703d43" stroke-width="5"/>
  <path d="M56 7L80 18L83 42L73 60L56 71L39 60L29 42L32 18Z" fill="#53354f" stroke="#f7ce83" stroke-width="3"/>
  <path d="M56 10L78 19L56 27L33 19ZM32 42L56 57L80 42L71 59L56 69L41 59Z" fill="#754758"/>
  <path d="M44 26H52V51H44ZM60 26H68V51H60Z" fill="#edab58" stroke="#6c404a" stroke-width="2" stroke-linejoin="round"/>
  <path d="M46 28H50V48H46ZM62 28H66V48H62Z" fill="#ffe5a9"/>
`);
for (const [id, file, mime] of [
  ["global", "global-arena.jpg", "jpeg"],
  ["palace", "locations/rose-palace.png", "png"],
]) {
  const backdrop = fs.readFileSync(path.join(root, "assets/podium", file)).toString("base64");
  save(`backdrop-${id}`, `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="810">
  <defs>
    <linearGradient id="atmosphere" x2="0%" y2="100%"><stop stop-color="#42377e" stop-opacity=".34"/><stop offset=".51" stop-color="#e27f78" stop-opacity=".04"/><stop offset="1" stop-color="#984d59" stop-opacity=".43"/></linearGradient>
    <radialGradient id="sun"><stop stop-color="#ffe7b3" stop-opacity=".48"/><stop offset="1" stop-color="#ffe7b3" stop-opacity="0"/></radialGradient>
  </defs>
  <image href="data:image/${mime};base64,${backdrop}" width="1440" height="810" preserveAspectRatio="xMidYMid slice"/>
  <rect width="1440" height="810" fill="url(#atmosphere)"/>
  <ellipse cx="1110" cy="188" rx="540" ry="345" fill="url(#sun)"/>
  <path d="M0 548Q720 509 1440 548M0 597Q720 538 1440 597M0 668Q720 565 1440 668" fill="none" stroke="#ffe0a4" stroke-opacity=".23" stroke-width="3"/>
</svg>`, 1440, 810);
}
// Keep the horizon and distant scenery. The collision terrain supplies the foreground.
const backgrounds = [
  ["global", "battle/backdrop-global.png", 1440, 480],
  ["dunes", "sunset-dunes.png", 2172, 456],
  ["pines", "pine-valley.png", 2172, 482],
  ["palace", "battle/backdrop-palace.png", 1440, 498],
  ["coast", "locations/palm-coast.png", 1672, 575],
];
for (const [id, file, sourceWidth, sceneryHeight] of backgrounds) {
  const bytes = fs.readFileSync(path.join(root, "assets/podium", file));
  const sourceHeight = bytes.readUInt32BE(20);
  if (bytes.readUInt32BE(16) !== sourceWidth || sourceHeight < sceneryHeight) {
    throw new Error(`Unexpected source dimensions for ${file}`);
  }
  const width = Math.min(1440, sourceWidth);
  const height = Math.round(sceneryHeight * width / sourceWidth);
  save(`scenery-${id}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${sourceWidth} ${sceneryHeight}">
    <image href="data:image/png;base64,${bytes.toString("base64")}" width="${sourceWidth}" height="${sourceHeight}"/>
  </svg>`, width, height);
}
fs.writeFileSync(path.join(output, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
fs.writeFileSync(path.join(output, "foot-anchors.json"), JSON.stringify(anchors, null, 2) + "\n");
fs.writeFileSync(path.join(output, "sources.json"), JSON.stringify({ rival: { source: replacementPath, sha256: crypto.createHash("sha256").update(replacement).digest("hex"), groups: ["legL", "legR", "armL", "armR", "torso", "head"], bodyViewBox: [70, -65, 1050, 1500], avatarViewBox: [365, 15, 330, 350] } }, null, 2) + "\n");
console.log(`Built ${manifest.length} cached battle textures from original artwork and collision geometry.`);

