// Imports artwork and DOM-free rules from the user's original v10 export.
const fs = require("node:fs");
const html = fs.readFileSync(".source-reference/dist/index.html", "utf8");
const start = html.indexOf("const CHARS=") + "const CHARS=".length;
let end = start,
  depth = 0,
  quoted = false,
  escaped = false;
for (; end < html.length; end++) {
  const c = html[end];
  if (quoted) {
    if (escaped) escaped = false;
    else if (c === "\\") escaped = true;
    else if (c === '"') quoted = false;
  } else if (c === '"') quoted = true;
  else if (c === "{") depth++;
  else if (c === "}" && --depth === 0) {
    end++;
    break;
  }
}
const characters = JSON.parse(html.slice(start, end));
fs.mkdirSync("src/game/podium", { recursive: true });
fs.writeFileSync("src/game/podium/characters.json", JSON.stringify(characters));
fs.cpSync(".source-reference/dist/assets", "assets/podium", {
  recursive: true,
});
for (const name of ["battle-physics", "duel-model", "duel-terrain"]) {
  fs.copyFileSync(
    `.source-reference/dist/${name}.js`,
    `src/game/podium/${name}.js`,
  );
}
for (const [id, c] of Object.entries(characters))
  console.log(id, Object.keys(c), c.parts && Object.keys(c.parts));
