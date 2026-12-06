const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");
const sharp = require("sharp");

const branding = path.join(__dirname, "../assets/branding");
const options = { font: { loadSystemFonts: false } };
const arena = fs.readFileSync(path.join(branding, "summit-arena-launch.jpg")).toString("base64");

function fighter(id, x) {
  const source = fs.readFileSync(path.join(branding, `splash-${id}.svg`), "utf8");
  const background = source.match(/<path d="M0 0H1086V1448H0V0Z" fill="(#[0-9A-Fa-f]{6})"\/>/);
  if (!background) throw new Error(`Missing background path for ${id}`);
  const transparentSource = source.replace(background[0], "");
  // Cut out the paths that recreate the backdrop between the legs.
  const backdropPaths = new RegExp(`<path d="([^"]+)" fill="${background[1]}"\\/>`, "g");
  const gaps = Array.from(transparentSource.matchAll(backdropPaths), ([, d]) => `<path d="${d}" fill="black"/>`).join("");
  const portrait = `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="1390" viewBox="133 16 820 1390">
    <mask id="fighter-cutout" maskUnits="userSpaceOnUse" x="0" y="0" width="1086" height="1448">
      <rect width="1086" height="1448" fill="white"/>${gaps}
    </mask>
    <g mask="url(#fighter-cutout)">${transparentSource.replace(backdropPaths, "")}</g>
  </svg>`;
  const png = new Resvg(portrait, options).render().asPng().toString("base64");
  return `<image x="${x}" y="37" width="310" height="525" href="data:image/png;base64,${png}"/>`;
}

const faceoff = `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="810" viewBox="0 0 1280 720">
  <image width="1280" height="720" href="data:image/jpeg;base64,${arena}"/>
  <g fill="#773f46" opacity=".32">
    <ellipse cx="245" cy="550" rx="125" ry="14"/>
    <ellipse cx="1035" cy="550" rx="125" ry="14"/>
  </g>
  ${fighter("chai", 90)}${fighter("rival", 880)}
</svg>`;

const faceoffPng = new Resvg(faceoff, options).render().asPng();
fs.writeFileSync(path.join(branding, "summit-svg-faceoff.png"), faceoffPng);
sharp(faceoffPng).webp({ quality: 92, effort: 4 }).toFile(path.join(branding, "summit-svg-faceoff.webp"));
