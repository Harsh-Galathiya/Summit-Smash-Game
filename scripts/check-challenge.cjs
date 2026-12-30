/** The computer gets better with the player's wins, kinder after losses, and learns tricks level by level. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
for (const type of [".png", ".webp"]) require.extensions[type] = (module, filename) => { module.exports = filename; };
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const { challengeFor, levelCoins, levelNews } = require("../src/game/podium/challenge.ts");
const { ranks } = require("../src/game/podium/ranks.ts");
const { Battle } = require("../src/game/podium/battle.ts");
const { matchAwards } = require("../src/game/podium/match-awards.ts");
const { sanitizeProfile } = require("../src/game/podium/profile-data.ts");
const spread = (wins, losses = 0, skill = "normal") => challengeFor(wins, losses, skill).aim.angle;
for (const skill of ["easy", "normal", "hard"]) for (let wins = 0; wins < 80; wins++) {
  const step = spread(wins, 0, skill) - spread(wins + 1, 0, skill);
  assert.ok(step > 0 && step < 2.5, "Every win makes the next rival a little better, never suddenly");
}
assert.equal(spread(80), spread(5000), "The climb ends");
for (const wins of [0, 12, 60]) {
  assert.ok(spread(wins, 0, "easy") > spread(wins) && spread(wins) > spread(wins, 0, "hard"), "The setting still counts");
  assert.ok(spread(wins, 2) > spread(wins, 1) && spread(wins, 1) > spread(wins), "Losing makes the next rival kinder");
  assert.equal(spread(wins, 3), spread(wins, 50));
}
assert.deepEqual([0, 2, 10, 18].map((wins) => challengeFor(wins, 0, "normal").tricks.length), [0, 1, 2, 3]);
assert.equal(levelNews.length, ranks.length);
assert.deepEqual([0, 1, 2, 7].map(levelCoins), [0, 0, 10, 60]);
assert.equal(sanitizeProfile({ wins: 4 }).losses, 0, "Older saves start without losses");
assert.equal(sanitizeProfile({ losses: 2 }).losses, 2);
const score = { winner: 0, hp: [50, 0], hits: 4, shots: 5, headshots: 9, trickHits: 9, bestCombo: 4, startles: 0, misses: { ridge: 0, short: 0, far: 0 } };
assert.equal(matchAwards({ ...score, challenge: { level: 7 } }).coins, 160, "A strong rival pays on top of the skill bonuses");
assert.equal(matchAwards({ ...score, winner: 1, challenge: { level: 7 } }).coins, 100, "Only a win pays for the level");

const random = Math.random;
Math.random = () => 0.5;
try {
  const used = [], game = new Battle("palace", "chai", "normal", "modi", undefined, challengeFor(20, 0, "normal"));
  let dizzied = false, powered = false;
  for (let i = 0; i < 20000 && used.length < 3 && game.phase !== "ended"; i++) {
    // Never finished, so the match lasts until all tricks are seen.
    game.hp[0] = 100;
    if (used.length === 2) game.hp[1] = 40;
    const before = game.phase;
    game.step(1 / 60, 16 / 9);
    if (game.canAim()) { dizzied ||= game.dizzy[0]; game.fire(70, 20); }
    if (game.shotSpecial === "power" && game.turn === 1) powered = true;
    else if (before === "enemy" && game.phase === "windup" && game.shotSpecial) used.push(game.shotSpecial);
  }
  assert.deepEqual(used, ["dizzy", "bouncy", "giant"], "Each trick is played once, and giant only when losing");
  assert.ok(powered, "A strong computer uses its weapon power");
  assert.deepEqual([4, 5].map((wins) => challengeFor(wins, 0, "normal").power), [false, true], "Weapon powers start at level 3");
  assert.ok(dizzied, "The player can be made dizzy");
} finally { Math.random = random; }
console.log("PASS challenge: smooth climb, setting, kindness after losses, tricks by level, level coins");
