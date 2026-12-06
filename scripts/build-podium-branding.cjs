// Generate Summit Smash: Leader Fight launch and Play Store graphics.
const fs = require("node:fs");
const path = require("node:path");
const { Resvg } = require("@resvg/resvg-js");
const sharp = require("sharp");
const target = path.join(__dirname, "../assets/branding");
const podium = path.join(__dirname, "../assets/podium");
fs.mkdirSync(target, { recursive: true });

const svg = (width, height, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;

const cup = (trim) => `
  <g stroke="#302039" stroke-width="18" stroke-linecap="round" stroke-linejoin="round">
    <path d="M-79-12C-148-45-158 47-71 48" fill="none" stroke="#302039" stroke-width="31"/>
    <path d="M-79-12C-148-45-158 47-71 48" fill="none" stroke="${trim}" stroke-width="14"/>
    <path d="M-91-37H91L73 36Q59 79 0 79Q-62 79-75 36Z" fill="${trim}"/>
    <path d="M-79 2Q0 33 79 2L73 36Q0 62-73 36Z" fill="#fff0d2" stroke="none"/>
    <ellipse cy="-38" rx="92" ry="28" fill="#fff0d2"/>
    <ellipse cy="-37" rx="63" ry="13" fill="#a96339" stroke="none"/>
  </g>
  <path d="M-17-89C-55-129 26-126 0-166M27-88C-4-112 48-124 36-148"
    fill="none" stroke="#fff0d2" stroke-width="12" stroke-linecap="round"/>`;

const emblem = `
  <ellipse cx="512" cy="685" rx="274" ry="40" fill="#302039"/>
  <path d="M285 633H403V576H621V633H739V690H285Z" fill="#b887b9" stroke="#302039" stroke-width="18" stroke-linejoin="round"/>
  <g transform="translate(376 545) rotate(15)">${cup("#ac88bd")}</g>
  <g transform="translate(648 545) rotate(-15) scale(-1 1)">${cup("#ef9a45")}</g>
  <path d="M512 332L530 384L584 403L530 421L512 474L494 421L440 403L494 384Z"
    fill="#ffd16e" stroke="#302039" stroke-width="12" stroke-linejoin="round"/>`;

const splashMark = svg(512, 512, `<g transform="translate(-177 -90) scale(.85)">${emblem}</g>`);
const image = (file, x, y, width, height, fit = "xMidYMid meet") => {
  const bytes = fs.readFileSync(file);
  const mime = file.endsWith(".jpg") ? "jpeg" : "png";
  return `<image x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="${fit}" href="data:image/${mime};base64,${bytes.toString("base64")}"/>`;
};
const wordmark = image(path.join(target, "arcade-wordmark.png"), 0, 0, 720, 250);
const wordmarkCanvas = svg(720, 250, wordmark);
const backdrop = `
  <defs><radialGradient id="shade"><stop stop-color="#302039" stop-opacity=".32"/><stop offset="1" stop-color="#302039" stop-opacity=".98"/></radialGradient></defs>
  <rect width="1280" height="720" fill="#302039"/>
  ${image(path.join(podium, "global-arena.jpg"), 0, 0, 1280, 720, "xMidYMid slice")}
  <rect width="1280" height="720" fill="url(#shade)"/>`;
function embeddedWordmark(x, y, scale) {
  return `<g transform="translate(${x} ${y}) scale(${scale})">${wordmark}</g>`;
}
const launch = svg(1280, 720, `${backdrop}
  <g transform="translate(300 -140) scale(.664)">${emblem}</g>
  ${embeddedWordmark(320, 330, .89)}`);
const feature = svg(1024, 500, `
  <g transform="scale(.8) translate(0 -48)">${backdrop}</g>
  <path d="M606 237Q735 57 882 220" fill="none" stroke="#fff0d2" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 17"/>
  <g transform="translate(430 -46) scale(.61)">${emblem}</g>
  ${embeddedWordmark(60, 143, .69)}`);

function render(name, source, width) {
  const options = { font: { loadSystemFonts: false } };
  if (width) options.fitTo = { mode: "width", value: width };
  const png = new Resvg(source, options).render().asPng();
  fs.writeFileSync(path.join(target, `${name}.png`), png);
  sharp(png).webp({ quality: 92, effort: 4 }).toFile(path.join(target, `${name}.webp`));
}
const icon = svg(1024, 1024, image(path.join(target, "icon.png"), 0, 0, 1024, 1024));
const adaptiveSize = 576;
const padding = (1024 - adaptiveSize) / 2;
// Extend the edge pixels into the launcher bleed without duplicating the artwork.
const bands = [
  { source: 0, length: 1, start: 0, size: padding },
  { source: 0, length: 1024, start: padding, size: adaptiveSize },
  { source: 1023, length: 1, start: padding + adaptiveSize, size: padding },
];
const adaptive = bands.flatMap(y => bands.map(x => `
  <svg x="${x.start}" y="${y.start}" width="${x.size}" height="${y.size}"
    viewBox="${x.source} ${y.source} ${x.length} ${y.length}" preserveAspectRatio="none">
    ${image(path.join(target, "icon.png"), 0, 0, 1024, 1024)}
  </svg>`)).join("");
render("adaptive-foreground", svg(1024, 1024, adaptive));
render("favicon", icon, 64);
fs.writeFileSync(path.join(target, "splash-mark.svg"), splashMark);
render("splash-mark", splashMark);
render("launch-screen", launch);
render("wordmark", wordmarkCanvas, 960);
render("play-icon", icon, 512);
render("play-feature-source", feature);
console.log("Built duel emblem, launcher graphics, and full-screen startup artwork.");
