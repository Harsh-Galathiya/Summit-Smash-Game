const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => {
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  module._compile(code, filename);
};
const { Battle } = require("../src/game/podium/battle.ts");
const { physics, terrainRules } = require("../src/game/podium/rules.ts");
const { artworkLoadReducer, initialArtworkLoad, allBattleArtwork } = require('../src/game/podium/artwork-loading.ts');
{
  let state = initialArtworkLoad;
  for (const bit of [1, 2, 4, 8]) state = artworkLoadReducer(state, {type:'loaded', bit});
  state = artworkLoadReducer(state, {type:'timeout'});
  assert.equal(state.issue, 'slow', 'Slow loading is not reported as a missing image');
  assert.notEqual(state.loaded, allBattleArtwork, 'Gameplay waits for the final image');
  state = artworkLoadReducer(state, {type:'loaded', bit:16});
  assert.equal(state.loaded, allBattleArtwork, 'An image arriving after the timeout completes readiness');
  assert.equal(state.issue, null, 'Late success dismisses the recovery overlay');
  assert.equal(artworkLoadReducer(state, {type:'timeout'}), state, 'A queued timeout cannot reject a ready arena');
  assert.equal(artworkLoadReducer(state, {type:'loaded',bit:16}), state, 'Duplicate load callbacks are harmless');
  let failed = artworkLoadReducer(initialArtworkLoad, {type:'failed'});
  failed = artworkLoadReducer(failed, {type:'timeout'});
  assert.equal(failed.issue, 'failed', 'A real image failure retains its error message');
  for (const bit of [1,2,4,8,16]) failed = artworkLoadReducer(failed, {type:'loaded',bit});
  assert.equal(failed.issue, null, 'Successful image recovery clears a prior failure');
  console.log('PASS slow artwork loading, late completion, real failure recovery and duplicate callbacks');
}
function advanceUntil(game, condition, maxSteps = 3000) {
  for (let i = 0; i < maxSteps; i++) {
    game.step(1 / 60, 16 / 9);
    if (condition()) return;
  }
  assert.fail(`Timed out in phase ${game.phase}`);
}
function exhaustiveAim(origin, direction, wind, ground, target, preferred) {
  let best = null;
  let bestScore = Infinity;
  for (let angle = 30; angle <= 62; angle += 2) {
    for (let power = 28; power <= 100; power++) {
      const flight = physics.forecast(origin, direction, angle, power, wind, ground, target);
      if (flight.hit.type !== "fighter") continue;
      const score = Math.abs(angle - preferred) * 4 + Math.abs(flight.y - target.y) * 0.05 + Math.abs(power - 72) * 0.08;
      if (score < bestScore) {
        bestScore = score;
        best = { angle, power };
      }
    }
  }
  return best;
}
const originalRandom = Math.random;
Math.random = () => 0.5;
try {
  for (const arena of ["palace", "great-wall", "taj-mahal", "liberty-harbor", "colosseum", "eiffel-tower"]) {
    const game = new Battle(arena);
    for (const aspect of [16 / 9, 20 / 9, 4 / 3]) {
      game.prepareViewport(aspect);
      const entry = game.camera.snapshot(aspect);
      const footY = (game.feet(0) - entry.y) / entry.height;
      assert.ok(footY > .65 && footY < .9, "Entry keeps feet above bottom controls");
    }
    advanceUntil(game, () => game.canAim());
    assert.deepEqual(game.guide(), game.forecast().pts.slice(0, 26), "Bounded guide matches live physics");
    for (const wind of [-3, 0, 3]) {
      const args = [game.origin(1), -1, wind, game.terrain.height, game.target(0), 42];
      const search = physics.createSolver(...args);
      search.step(3, Infinity);
      assert.ok(search.evaluated <= 3, "AI yields after its candidate budget");
      while (!search.done) search.step(17, Infinity);
      const original = exhaustiveAim(...args);
      assert.deepEqual(search.result, original, "The optimized search preserves the exhaustive result");
      if (original) assert.ok(search.evaluated < 600, "A hittable opening should prune most candidates");
    }
    game.setPaused(true);
    const clock = game.clock;
    const cam = game.camera.snapshot(16 / 9);
    for (let i = 0; i < 120; i++) game.step(1 / 60, 16 / 9);
    assert.equal(game.clock, clock);
    assert.deepEqual(game.camera.snapshot(16 / 9), cam);
    assert.equal(game.fire(), false);
    game.setPaused(false);
    while (game.phase !== "ended") {
      if (game.canAim()) {
        const aim = physics.solve(
          game.origin(0),
          1,
          game.wind,
          game.terrain.height,
          game.target(1),
        );
        assert.ok(aim, `Player can reach opponent on ${arena}`);
        game.aim(aim.angle, aim.power);
        const forecast = game.forecast();
        assert.equal(forecast.hit.type, "fighter");
        assert.ok(game.fire());
        assert.equal(game.fire(), false, "Cannot throw twice");
      }
      advanceUntil(game, () => game.canAim() || game.phase === "ended");
      assert.ok(game.turnNumber < 30, "Battle must reach a result");
    }
    assert.equal(game.winner, 0);
    assert.equal(game.hp[1], 0);
    assert.equal(game.shots, 4);
    assert.equal(game.hits, 4);
    assert.equal(game.damage, 100);
    assert.equal(game.fire(), false);
    console.log(
      `PASS ${arena}: full duel, AI turns, four direct hits, knockback, pause, result`,
    );
    const miss = new Battle(arena);
    advanceUntil(miss, () => miss.canAim());
    miss.fire(18, 20);
    advanceUntil(miss, () => miss.phase === "impact");
    assert.equal(miss.hp[1], 100);
    assert.ok(
      miss.feedback.includes("aim higher") || miss.feedback.includes("pull"),
    );
    console.log(`PASS ${arena}: missed throw feedback`);
    let responseFrames = 0;
    while (!(miss.turn === 1 && miss.phase === "flight") && responseFrames < 120) {
      miss.step(1 / 60, 16 / 9);
      responseFrames++;
    }
    assert.equal(miss.turn, 1);
    assert.equal(miss.phase, "flight", "CPU releases within two seconds of the player impact");
    console.log(`PASS ${arena}: CPU released ${(responseFrames / 60).toFixed(2)}s after player impact`);
    advanceUntil(miss, () => miss.canAim());
    assert.equal(miss.angle, 18);
    assert.equal(miss.power, 20, "AI must preserve player aim");
  }
  const sling = new terrainRules.SlingAim();
  const invalid = new Battle("palace");
  advanceUntil(invalid, () => invalid.canAim());
  invalid.aim(NaN, Infinity);
  assert.equal(invalid.angle, 44);
  assert.equal(invalid.power, 72);
  assert.equal(invalid.fire(NaN, 70), false);
  const clockBeforeInvalidFrame = invalid.clock;
  invalid.step(-1, 16 / 9);
  invalid.step(NaN, 16 / 9);
  assert.equal(invalid.clock, clockBeforeInvalidFrame);
  assert.ok(invalid.fire(44.4, 71.6));
  const expected = physics.launch(invalid.origin(0), 1, invalid.angle, invalid.power);
  advanceUntil(invalid, () => invalid.phase === "flight");
  assert.deepEqual(invalid.shot, expected, "Live throw uses the same rounded values as the HUD and guide");
  sling.begin(300, 100, 450);
  assert.equal(sling.release(305, 102).valid, false);
  sling.begin(300, 100, 450);
  const aim = sling.release(170, 230);
  assert.equal(aim.valid, true);
  assert.equal(aim.angle, 45);
  assert.equal(aim.power, 100);
  assert.equal(sling.start, null);
  console.log("PASS pull-to-aim, tap/forward cancellation, power clamp");
} finally {
  Math.random = originalRandom;
}
