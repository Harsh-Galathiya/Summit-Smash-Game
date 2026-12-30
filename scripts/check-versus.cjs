/** Two friends on one phone: both sides aim, keep their own tricks and score, and may begin. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText, filename);
const { Battle } = require("../src/game/podium/battle.ts");
const { physics } = require("../src/game/podium/rules.ts");
const { watchSounds } = require("../src/game/podium/sound-cues.ts");
const until = (game, done, seen = () => {}) => {
  for (let i = 0; i < 4000; i++) { game.step(1 / 60, 16 / 9); seen(); if (done()) return; }
  assert.fail(`Timed out in phase ${game.phase}`);
};
const start = (first = 0) => {
  const game = new Battle("palace", "chai", "normal", "modi", { first });
  until(game, () => game.canAim());
  return game;
};
/** Aims like a perfect player. */
const solve = (game) => {
  const side = game.turn, search = physics.createSolver(game.origin(side), side ? -1 : 1, game.wind, game.terrain.height, game.target(1 - side), 44);
  while (!search.done) search.step(50, Infinity);
  return search.result;
};
const random = Math.random;
Math.random = () => 0.5;
try {
  for (const first of [0, 1]) {
    const game = start(first), hear = watchSounds(game), heard = [];
    assert.equal(game.turn, first, "The chosen friend begins");
    let last = 1 - first;
    while (game.winner === null) {
      assert.notEqual(game.turn, last, "Turns alternate");
      last = game.turn;
      const aim = solve(game);
      assert.ok(aim, "The rival can be reached from both sides");
      game.aim(aim.angle, aim.power);
      assert.deepEqual(game.guide(), game.forecast().pts.slice(0, 26), "The dotted guide is the real throw");
      const before = game.hp[1 - last];
      assert.ok(game.fire());
      until(game, () => game.canAim() || game.phase === "ended", () => {
        assert.notEqual(game.phase, "enemy", "The computer never throws");
        heard.push(...hear().cues.map(({ sound }) => sound));
      });
      assert.ok(game.hp[1 - last] < before, "A perfect throw hurts the other friend");
    }
    until(game, () => game.phase === "ended", () => heard.push(...hear().cues.map(({ sound }) => sound)));
    assert.equal(game.winner, first, "With perfect throws the beginner wins, so rematches swap who begins");
    assert.ok(heard.includes("win") && !heard.includes("lose"), "Friends always hear the winner's tune");
    for (const side of [0, 1]) {
      const { shots, hits, damage } = game.scoreOf(side);
      assert.equal(hits, shots);
      assert.equal(damage, 100 - game.hp[1 - side], "Every friend has a separate score");
    }
  }
  const game = start();
  game.aim(30, 40);
  game.pickSpecial("dizzy"); assert.equal(game.special, "dizzy");
  const aim = solve(game); game.fire(aim.angle, aim.power);
  until(game, () => game.canAim());
  assert.equal(game.turn, 1);
  assert.deepEqual(game.dizzy, [false, true]);
  assert.deepEqual([game.angle, game.power], [44, 72], "Player 2 has an own aim");
  assert.ok(Object.values(game.specials).every(Boolean), "Player 2 has all own tricks");
  Math.random = () => 1;
  game.aim(50, 60); game.fire();
  Math.random = () => 0.5;
  assert.deepEqual([game.shotAngle, game.shotPower], [58, 72], "A dizzy throw wobbles");
  assert.deepEqual(game.dizzy, [false, false], "Only one throw is dizzy");
  until(game, () => game.canAim());
  assert.equal(game.turn, 0);
  assert.deepEqual([game.angle, game.power], [aim.angle, aim.power], "Player 1 finds the last aim again");
  assert.equal(game.specials.dizzy, false, "A trick is used once");
  const solo = new Battle("palace", "chai", "normal", "modi");
  until(solo, () => solo.canAim()); solo.fire(18, 20);
  until(solo, () => solo.phase === "enemy");
  assert.equal(solo.canAim(), false, "Alone, the computer still has the right side");
  console.log("PASS versus: turns, guide, own aim, tricks and score, dizzy wobble, first throw, solo unchanged");
} finally { Math.random = random; }
