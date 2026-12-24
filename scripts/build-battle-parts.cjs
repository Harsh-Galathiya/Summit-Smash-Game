// Slice chai (characters.json) and rival (rival-motion.svg) into articulated body-part WebP layers.
const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");
const sharp = require("sharp");

const partNames = ["legL", "legR", "armL", "armR", "torso", "head"];
const pivots = {
  chai: { waist: [117, 252], neck: [116, 102], armL: [65, 139], armR: [165, 139], legL: [88, 266], legR: [144, 266] },
  rival: { waist: [117, 222], neck: [116, 112], armL: [69, 142], armR: [162, 142], legL: [94, 232], legR: [143, 232] },
};

async function build() {
  const root = path.resolve(__dirname, "..");
  const outDir = path.join(root, "assets/podium/battle/parts");
  fs.mkdirSync(outDir, { recursive: true });
  const characters = require("../src/game/podium/characters.json");
  const rivalSvg = fs.readFileSync(path.join(root, "assets/podium/characters/rival-motion.svg"), "utf8");
  const masks = [...rivalSvg.matchAll(/<mask\b[\s\S]*?<\/mask>/g)].map(m => m[0]).join("");
  const groups = [...rivalSvg.matchAll(/<g\b[\s\S]*?<\/g>/g)].map(m => m[0]);
  if (groups.length !== 6) throw new Error("Expected six body groups in rival-motion.svg");

  const options = { font: { loadSystemFonts: false } };
  const layout = {};
  const pending = [];

  async function savePart(hero, part, svg) {
    const basePng = Buffer.from(new Resvg(svg, { ...options, fitTo: { mode: "width", value: 260 } }).render().asPng());
    const { data, info } = await sharp(basePng).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let minX = info.width, minY = info.height, maxX = -1, maxY = -1;
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        if (data[(y * info.width + x) * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const left = Math.max(0, minX - 2);
    const top = Math.max(0, minY - 2);
    const width = Math.min(info.width, maxX + 3) - left;
    const height = Math.min(info.height, maxY + 3) - top;
    layout[hero].parts[part] = { left, top, width, height };

    for (const d of [1, 2, 3]) {
      const hiPng = Buffer.from(new Resvg(svg, { ...options, fitTo: { mode: "width", value: 260 * d } }).render().asPng());
      const file = `${hero}-${part}${d === 1 ? "" : `@${d}x`}.webp`;
      pending.push(
        sharp(hiPng)
          .extract({ left: left * d, top: top * d, width: width * d, height: height * d })
          .webp({ quality: 92, effort: 4 })
          .toFile(path.join(outDir, file)),
      );
    }
  }

  // Chai parts from characters.json
  layout.chai = { pivots: pivots.chai, parts: {} };
  const chai = characters.chai;
  const chaiDefs = Object.entries(chai.parts)
    .map(([name, p]) => (p.m ? `<clipPath id="${name}"><path d="${p.m}"/></clipPath>` : ""))
    .join("");
  const chaiPartSpecs = {
    legL: ["legL"],
    legR: ["legR"],
    armL: ["armL"],
    armR: ["armR"],
    torso: ["pelvis", "filler", "torso"],
    head: ["head"],
  };
  // Joint caps sit on the pivots and fill the notch a limb leaves when it rotates away.
  // Colours are sampled from the art they overlap (sleeve, trouser, waistband), and hip
  // caps stay under the kurta hem, so none of them shows in the rest pose.
  const chaiExtras = {
    torso: '<circle cx="332" cy="500" r="54" fill="#FCE2BD"/><circle cx="745" cy="500" r="54" fill="#FCE2BD"/><circle cx="425" cy="1000" r="44" fill="#F8D4A9"/><circle cx="650" cy="1000" r="44" fill="#F8D4A9"/>',
    armL: '<circle cx="336" cy="498" r="50" fill="#FCE2BD"/>',
    armR: '<circle cx="738" cy="498" r="50" fill="#FCE2BD"/>',
  };
  for (const part of partNames) {
    const body = chaiPartSpecs[part].map(n => {
      if (n === "filler") return chai.filler ? `<path d="${chai.filler[0]}" fill="${chai.filler[1]}"/>` : "";
      const p = chai.parts[n];
      return `<g ${p.m ? `clip-path="url(#${n})"` : ""}>${p.ids.map(i => (chai.pool[i] ? `<path d="${chai.pool[i][0]}" fill="${chai.pool[i][1]}"/>` : "")).join("")}</g>`;
    }).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="370" viewBox="70 -65 1050 1500"><defs>${chaiDefs}</defs>${chaiExtras[part] ?? ""}${body}</svg>`;
    await savePart("chai", part, svg);
  }

  // Rival parts from rival-motion.svg (legL, legR, armL, armR, torso, head)
  layout.rival = { pivots: pivots.rival, parts: {} };
  const rivalExtras = {
    torso: '<circle cx="348" cy="510" r="50" fill="#F5E7DE"/><circle cx="722" cy="510" r="50" fill="#F5E7DE"/><ellipse cx="535" cy="852" rx="140" ry="40" fill="#2D3C5C"/>',
    armL: '<circle cx="346" cy="504" r="44" fill="#F5E7DE"/>',
    armR: '<circle cx="734" cy="504" r="44" fill="#F5E7DE"/>',
  };
  for (let i = 0; i < partNames.length; i++) {
    const part = partNames[i];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="370" viewBox="70 -65 1050 1500"><defs>${masks}</defs>${rivalExtras[part] ?? ""}${groups[i]}</svg>`;
    await savePart("rival", part, svg);
  }

  await Promise.all(pending);
  fs.writeFileSync(path.join(root, "assets/podium/battle/part-layout.json"), JSON.stringify(layout, null, 2) + "\n");
  console.log("Built 36 articulated fighter part WebPs and part-layout.json.");
}

build().catch(err => { console.error(err); process.exitCode = 1; });

