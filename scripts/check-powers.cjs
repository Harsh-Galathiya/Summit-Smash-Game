/** The six weapon powers: they fill with hits, do what their button says, and end. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
for (const type of [".png", ".webp"]) require.extensions[type] = (module, filename) => { module.exports = filename; };
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const { Battle } = require("../src/game/podium/battle.ts");
const { heroes } = require("../src/game/podium/catalog.ts");
const { physics } = require("../src/game/podium/rules.ts");
const { burnDamage, burnTurns, freezeDamage, powerHits, powers } = require("../src/game/podium/powers.ts");
const { watchSounds } = require("../src/game/podium/sound-cues.ts");
const until = (game, done) => { for (let i = 0; i < 4000; i++) { game.step(1 / 60, 16 / 9); if (done()) return; } assert.fail(`Timed out in phase ${game.phase}`); };
const next = (game) => { const n = game.turnNumber; until(game, () => (game.turnNumber > n && game.canAim()) || game.phase === "ended"); };
/** Two friends, so every throw is chosen here. */
const start = (hero, other = hero === "chai" ? "rival" : "chai") => { const game = new Battle("palace", hero, "normal", other, { first: 0 }); until(game, () => game.canAim()); return game; };
const aimed = (game) => {
  const side = game.turn, search = physics.createSolver(game.origin(side), side ? -1 : 1, game.wind, game.terrain.height, game.target(1 - side), 44);
  while (!search.done) search.step(50, Infinity);
  return search.result;
};
const hit = (game) => { const { angle, power } = aimed(game); assert.ok(game.fire(angle, power)); };
const miss = (game) => assert.ok(game.fire(70, 20));
const withPower = (hero) => { const game = start(hero); game.charge[0] = powerHits; game.pickSpecial("power"); assert.equal(game.special, "power"); return game; };
const random = Math.random;
Math.random = () => 0.5;
try {
  for (const { id } of heroes) assert.ok(powers[id].detail.length <= 52, `${id}: the explanation fits one line`);
  const fill = start("chai");
  fill.pickSpecial("power"); assert.equal(fill.special, null, "An empty power cannot be chosen");
  miss(fill); next(fill); assert.deepEqual(fill.charge, [0, 0], "A miss fills nothing");
  hit(fill); next(fill); assert.deepEqual(fill.charge, [1, 1], "A hit fills both: the loser gets a chance too");

  const deal = withPower("rival"); deal.hp[0] = 40; hit(deal); next(deal);
  assert.ok(deal.hp[1] < 100 && deal.hp[0] > 40 && deal.hp[0] <= 100, "Golden Deal brings health back");
  assert.equal(deal.charge[0], 0, "A power empties, and does not fill itself");
  const rich = withPower("rival"); hit(rich); next(rich); assert.equal(rich.hp[0], 100, "Never more than full health");

  const guard = withPower("scout"); miss(guard); next(guard);
  assert.deepEqual(guard.shield, [true, false], "The flowers open even after a miss");
  const plain = start("scout"); miss(plain); next(plain);
  hit(guard); next(guard); hit(plain); next(plain);
  assert.equal(100 - guard.hp[0], Math.ceil((100 - plain.hp[0]) / 2), "The next hit is halved");
  assert.equal(guard.shield[0], false, "The flowers guard once");

  const ice = withPower("santa"); hit(ice); next(ice);
  assert.deepEqual([ice.turn, ice.frozen[1]], [0, true], "A frozen rival misses a turn");
  assert.ok(100 - ice.hp[1] <= freezeDamage);
  miss(ice); next(ice);
  assert.deepEqual([ice.turn, ice.frozen[1]], [1, false], "The next throw breaks the ice");
  const thaw = withPower("santa"); miss(thaw); next(thaw); assert.equal(thaw.turn, 1, "A miss freezes nobody");

  const fire = withPower("rahul"); hit(fire);
  until(fire, () => fire.phase === "impact"); let left = fire.hp[1]; next(fire);
  for (let i = 0; i < burnTurns; i++) { assert.equal(fire.hp[1], left -= burnDamage, "The burn hurts at the start of the turn"); miss(fire); next(fire); miss(fire); next(fire); }
  assert.equal(fire.hp[1], left, "The fire goes out");
  const ember = withPower("rahul"); hit(ember); until(ember, () => ember.phase === "impact"); ember.hp[1] = 3; next(ember);
  assert.deepEqual([ember.hp[1], ember.winner], [1, null], "Fire never knocks anybody out");

  // The same clumsy throws, with and without a power.
  const land = (hero, power) => {
    let hits = 0;
    for (const da of [-6, 0, 6]) for (const dp of [-24, -16, -8, -4, 0, 4, 8]) {
      const game = power ? withPower(hero) : start(hero), { angle, power: strength } = aimed(game);
      game.fire(angle + da, strength + dp); next(game); hits += Number(game.hp[1] < 100);
    }
    return hits;
  };
  const tea = [land("chai", false), land("chai", true)], wings = [land("modi", false), land("modi", true)];
  console.log(`tea ${tea.join(" -> ")}, wings ${wings.join(" -> ")} of 21 clumsy throws`);
  assert.ok(tea[1] >= tea[0] + 2, "Tea hits what lands near");
  assert.ok(wings[1] >= wings[0] + 5 && wings[1] < 21, "Wings help a lot, but a wild throw can still miss");

  const loud = withPower("santa"), hear = watchSounds(loud), heard = []; hit(loud);
  const n = loud.turnNumber; until(loud, () => { heard.push(...hear().cues.map(({ sound }) => sound)); return loud.turnNumber > n; });
  assert.ok(heard.includes("power") && heard.includes("freeze"));
  const legacy = new Battle("palace", "chai", "hard", "santa"); legacy.charge[1] = powerHits;
  until(legacy, () => legacy.canAim()); miss(legacy); until(legacy, () => legacy.turn === 1 && legacy.phase === "flight");
  assert.equal(legacy.shotSpecial, null, "The computer uses powers only from the level that allows it");
} finally { Math.random = random; }
console.log("PASS weapon powers: filling, tea, deal, flowers, ice, fire, wings and their sounds");
