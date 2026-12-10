// Rasterize the existing vectors and exact collision terrain once, not on every frame.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { Resvg } = require("@resvg/resvg-js");
const sharp = require("sharp");
async function build() {
const root = path.resolve(__dirname, "..");
const output = path.join(root, "assets/podium/battle");
fs.mkdirSync(output, { recursive: true });
const characters = require("../src/game/podium/characters.json");
const terrain = require("../src/game/podium/duel-terrain");
const options = { font: { loadSystemFonts: false } };
const manifest = [];
const anchors = {};
const pending = [];
const replacementPath = "assets/podium/characters/rival-motion.svg";
const replacement = fs.readFileSync(path.join(root, replacementPath), "utf8");
const replacementBody = replacement.replace(/^\s*<svg\b[^>]*>/, "").replace(/<\/svg>\s*$/, "");
const replacementMasks = [...replacement.matchAll(/<mask\b[\s\S]*?<\/mask>/g)].map(m => m[0]).join("");
const replacementGroups = [...replacement.matchAll(/<g\b[\s\S]*?<\/g>/g)].map(m => m[0]);
if (replacementGroups.length !== 6) throw new Error("Expected six body groups in the supplied rival SVG");
function save(name, svg, width, height, density = 1) {
  const file = `${name}${density === 1 ? "" : `@${density}x`}.webp`;
  const webpFile = `${name}${density === 1 ? "" : `@${density}x`}.webp`;
  const png = new Resvg(svg, { ...options, fitTo: { mode: "width", value: width * density } }).render().asPng();
  pending.push(sharp(png).webp({ quality: 92, effort: 4 }).toFile(path.join(output, webpFile)));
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
const rock = (await sharp(path.join(root, "assets/podium/cliff-rock-texture.webp")).png().toBuffer()).toString("base64");
const scenes = [
  ["palace", "global", "#e5a16f", "#9c5f69", "#ffe0b1"],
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

await Promise.all(pending);
for (const item of manifest) item.bytes = fs.statSync(path.join(output, item.file)).size;
fs.writeFileSync(path.join(output, "manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
fs.writeFileSync(path.join(output, "foot-anchors.json"), JSON.stringify(anchors, null, 2) + "\n");
fs.writeFileSync(path.join(output, "sources.json"), JSON.stringify({ rival: { source: replacementPath, sha256: crypto.createHash("sha256").update(replacement).digest("hex"), groups: ["legL", "legR", "armL", "armR", "torso", "head"], bodyViewBox: [70, -65, 1050, 1500], avatarViewBox: [365, 15, 330, 350] } }, null, 2) + "\n");
console.log(`Built ${manifest.length} cached battle textures from original artwork and collision geometry.`);


}
build().catch(error => { console.error(error); process.exitCode = 1; });
