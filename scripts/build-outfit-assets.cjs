const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { Resvg } = require("@resvg/resvg-js");
const sharp = require("sharp");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);
const { outfits, outfitColor } = require("../src/game/podium/progression.ts");
const characters = require("../src/game/podium/characters.json");
const output = path.join(__dirname, "../assets/podium/outfits");
fs.mkdirSync(output, { recursive: true });
for (const outfit of outfits.filter(o => o.id !== "classic")) {
  for (const [hero, c] of Object.entries(characters)) {
    const parts = ["pelvis", "legL", "legR", "torso", "head", "armL", "armR"].filter(name => c.parts[name]);
    const defs = parts.map(name => c.parts[name].m ? `<clipPath id="${name}"><path d="${c.parts[name].m}"/></clipPath>` : "").join("");
    const art = parts.map(name => `<g ${c.parts[name].m ? `clip-path="url(#${name})"` : ""}>${hero === "rival" && name === "legL" ? `<path d="M400.8 1039.7L471.3 1060C470 1120 463 1190 466.8 1250.8L406.7 1238C402 1170 397 1100 400.8 1039.7Z" fill="${outfitColor("#40537B", outfit.id, name)}"/>` : ""}${c.parts[name].ids.map(i => c.pool[i] ? `<path d="${c.pool[i][0]}" fill="${outfitColor(c.pool[i][1], outfit.id, name)}"/>` : "").join("")}</g>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="144" viewBox="70 -65 1050 1500"><defs>${defs}</defs>${art}</svg>`;
    fs.writeFileSync(path.join(output, `${hero}-${outfit.id}.svg`), svg);
    for (const density of [1, 2, 3]) {
      const png = new Resvg(svg, { fitTo: { mode: "width", value: 112 * density }, font: { loadSystemFonts: false } }).render().asPng();
      fs.writeFileSync(path.join(output, `${hero}-${outfit.id}${density === 1 ? "" : `@${density}x`}.png`), png);
      sharp(png).webp({ quality: 92, effort: 4 }).toFile(path.join(output, `${hero}-${outfit.id}${density === 1 ? "" : `@${density}x`}.webp`));
    }
  }
}
console.log("Generated six outfit previews in the original vector style at 1x/2x/3x, plus editable SVGs.");
