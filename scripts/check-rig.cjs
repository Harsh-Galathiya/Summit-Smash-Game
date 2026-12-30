// Fighters: safe rotation strings, one object per throw that leaves from the hand, the same
// knockback at 60 Hz and 120 Hz, joined model pieces, and menu fighters that are built once.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => {
  const code = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  module._compile(code, filename);
};
const { Battle } = require("../src/game/podium/battle.ts");
const { physics } = require("../src/game/podium/rules.ts");
const { rotationDegrees } = require("../src/game/podium/rotation.ts");
const { throwOrigin } = require("../src/game/podium/throw-grip.ts");

const DT = 1 / 120;
{
  for (const angle of [0, -0, Number.MIN_VALUE, -Number.MIN_VALUE, 1e-310, -1e-310, 1e-12, NaN, Infinity, -Infinity, Number.MAX_VALUE]) {
    const value = rotationDegrees(angle);
    assert.match(value, /^-?\d+(\.\d+)?deg$/, `Native rotation is a finite decimal: ${angle}`);
    assert.ok(Math.abs(parseFloat(value)) <= 360);
  }
  assert.equal(rotationDegrees(1e-310), "0deg", "Subnormal spring angles cannot reach Android's stod parser");
  assert.equal(rotationDegrees(725), "5deg", "Long-running rotations stay bounded");
  assert.equal(rotationDegrees(-44.123456), "-44.1235deg", "Visible angles retain subpixel precision");
  console.log("PASS Android-safe rotation strings, subnormal values and long-running angles");
}
{
  const game = new Battle("palace");
  game.setAimPull(true, true, NaN);
  assert.equal(game.aimPull.strength, 0);
  game.setAimPull(false, true, 1);
  assert.deepEqual(game.aimPull, { active: false, valid: false, strength: 0 });
  console.log("PASS a broken or cancelled pull never reaches the arm");
}

{
  for (const playerHero of ['chai', 'rival']) {
    for (const side of [0, 1]) {
      for (const angle of [18, 44, 78]) {
        const game = new Battle('palace', playerHero);
        game.phase = side ? 'enemy' : 'aim';
        game.turn = side;
        game.angle = angle;
        game.enemyAimAngle = angle;
        game.clock = 999;
        game.setAimPull(true, true, 1);
        for (let i = 0; i < 40; i++) game.step(DT, 16 / 9);
        assert.ok(game.holdingCup(side), 'Only the current thrower holds a cup');
        assert.ok(!game.holdingCup(1 - side), 'The waiting fighter has no duplicate cup');
        game.enemyAimAngle = angle;
        const forecastOrigin = game.origin(side);
        assert.ok(game.fire(angle, 80));
        assert.ok(game.holdingCup(side), 'Cup remains in the hand throughout windup');
        for (let i = 0; i < 120 && game.phase === 'windup'; i++) game.step(DT, 16 / 9);
        assert.equal(game.phase, 'flight');
        assert.ok(!game.holdingCup(side), 'Held cup disappears exactly when the projectile is released');
        const hand = throwOrigin(angle, side, game.bodies[side].x, game.feet(side), game.bodies[side].angle);
        for (let axis = 0; axis < 2; axis++) {
          assert.ok(Math.abs(hand[axis] - forecastOrigin[axis]) < 1e-7, 'Rendered grip matches the forecast origin');
          assert.ok(Math.abs(hand[axis] - (axis ? game.shot.y : game.shot.x)) < 1e-7, 'Projectile starts in the visible hand without teleporting');
        }
      }
    }
  }
  console.log('PASS both fighters and sides: one object per throw, released exactly from the hand');
}

const originalRandom = Math.random;
Math.random = () => 0.5;
try {
  const run = (frameDt) => {
    const game = new Battle("palace");
    const until = (cond) => { for (let i = 0; i < 6000 && !cond(); i++) game.step(frameDt, 16 / 9); };
    until(() => game.canAim());
    const start = game.bodies[1].x;
    const aim = physics.solve(game.origin(0), 1, game.wind, game.terrain.height, game.target(1));
    assert.ok(game.fire(aim.angle, aim.power));
    until(() => game.phase === "impact");
    assert.equal(game.lastHitSide, 1, "The test throw lands");
    until(() => game.lastHitAge >= 0.5 - 1e-9);
    return game.bodies[1].x - start;
  };
  const at60 = run(1 / 60), at120 = run(1 / 120);
  assert.ok(at60 > 5, "A direct hit pushes the fighter back");
  assert.ok(Math.abs(at60 - at120) < 3, "Knockback distance matches at 60 Hz and 120 Hz");
  console.log(`PASS knockback of ${at60.toFixed(0)} at 60 Hz and ${at120.toFixed(0)} at 120 Hz`);
} finally {
  Math.random = originalRandom;
}

// Menu fighters: built once, and outfits can be changed back and forth without rebuilding.
(async () => {
  const Module = require("node:module");
  const THREE = require("three");
  for (const type of [".webp", ".png", ".glb"]) require.extensions[type] = (module, filename) => { module.exports = filename; };
  let reads = 0;
  const suit = new THREE.MeshStandardMaterial({ name: "Suit", color: "#ffffff", map: new THREE.Texture() });
  const load = Module._load;
  const resolve = Module._resolveFilename;
  Module._resolveFilename = function (request, ...rest) { return resolve.call(this, request.startsWith("@/") ? require("node:path").join(__dirname, "../src", request.slice(2)) : request, ...rest); };
  Module._load = function (request, ...rest) {
    if (request === "./load-glb") return { loadGlbFromModule: async () => {
      reads++;
      const scene = new THREE.Group();
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), suit.clone());
      mesh.name = "Skin";
      scene.add(mesh);
      return { scene, animations: [] };
    } };
    if (request === "./fighter-rig-3d") return { FighterRig3D: class {} };
    return load.call(this, request, ...rest);
  };
  const { fetchFighter, readyFighter, restFighters } = require("../src/components/game/fighter-wardrobe.ts");
  const { buildCharacter, dressFighter } = require("../src/components/game/fighter-model.ts");
  {
    const bone = new THREE.Bone(), skeleton = new THREE.Skeleton([bone]), scene = new THREE.Group();
    scene.add(bone);
    const piece = (name, material, x, uv = true) => {
      const geometry = new THREE.BoxGeometry(1, 2, 1).translate(x, 0, 0), count = geometry.attributes.position.count;
      geometry.setAttribute("skinIndex", new THREE.BufferAttribute(new Uint8Array(count * 4), 4));
      geometry.setAttribute("skinWeight", new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
      if (!uv) geometry.deleteAttribute("uv");
      const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial(material));
      mesh.name = name;
      scene.add(mesh);
      mesh.bind(skeleton, new THREE.Matrix4());
      return mesh;
    };
    const cloth = piece("Shawl", { name: "Cloth", map: new THREE.Texture() }, 0);
    piece("Shorts", {}, 4, false).material = cloth.material;
    piece("Eyes", { color: "#ff0000" }, 8, false);
    piece("Nose", { color: "#00ff00" }, 12);
    piece("Eyelids", { color: "#0000ff" }, 16);
    piece("Walking_Stick", { color: "#ffffff" }, 20);
    piece("Glass", { transparent: true, opacity: 0.1 }, 24);
    const blink = new THREE.AnimationClip("Idle", 1, [new THREE.NumberKeyframeTrack("Eyelids.morphTargetInfluences", [0, 1], [0, 1])]);
    const model = buildCharacter({ scene, animations: [blink, new THREE.AnimationClip("Talk", 1, [new THREE.NumberKeyframeTrack("Eyelids.morphTargetInfluences", [0, 1], [0, 1])])] });
    const names = [];
    model.root.traverse((child) => { if (child.isMesh) names.push(child.name); });
    assert.deepEqual(names.sort(), ["Eyelids", "Glass", "Joined_Cloth", "Joined_Details", "Walking_Stick"], "Pieces are joined, except those that move on their own");
    assert.equal(model.staticStick.name, "Walking_Stick");
    assert.ok(model.actions.Talk, "The talking clip is used");
    for (const { _clip: clip } of Object.values(model.actions)) assert.equal(clip.tracks.length, 0, "Clips leave the face to the voice");
    assert.equal(model.height, 2, "Joining does not change the size of the fighter");
    const colors = scene.getObjectByName("Joined_Details").geometry.attributes.color;
    assert.deepEqual([colors.getX(0), colors.getY(0), colors.getX(24), colors.getY(24)], [1, 0, 0, 1], "Each piece keeps its colour");
    dressFighter(model.root, "royal");
    assert.equal(scene.getObjectByName("Joined_Cloth").material.color.getHexString(), "b795dc", "Joined clothes still change colour");
    console.log("PASS model pieces are joined without losing colours, size, stick or blinking");
  }
  for (const hero of ["rival", "chai", "scout", "santa", "rahul", "modi", "rival"]) await fetchFighter(hero);
  const rival = readyFighter("rival");
  assert.equal(await fetchFighter("rival"), rival);
  assert.equal(reads, 13, "Six fighters, the head of the rival and six weapons: each file is read once");
  for (const { id } of require("../src/game/podium/catalog.ts").heroes) assert.ok(readyFighter(id).prop.geometry.attributes.position.count > 20, `${id} has something to throw`);
  const cloth = () => rival.root.children[0].material;
  const original = cloth().map;
  assert.ok(original);
  for (const outfit of ["royal", "jade", "midnight"]) {
    dressFighter(rival.root, outfit);
    assert.equal(cloth().map, null);
    assert.notEqual(cloth().color.getHexString(), "ffffff");
  }
  restFighters();
  dressFighter(rival.root, "classic");
  assert.equal(cloth().map, original);
  assert.equal(cloth().color.getHexString(), "ffffff");
  console.log("PASS menu fighters are built once and change outfits both ways");
})().catch((error) => { console.error(error); process.exitCode = 1; });
