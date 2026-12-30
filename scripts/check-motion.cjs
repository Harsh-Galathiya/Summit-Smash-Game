// The 3D fighters: pose logic for every situation, and the real skeletons' hand placement.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
}).outputText, filename);
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return resolve.call(this, request.startsWith('@/') ? path.join(root, 'src', request.slice(2)) : request, ...rest);
};
const { motionTarget, followMotion, restMotion } = require('../src/game/podium/fighter-motion.ts');
const { throwGrip, throwOrigin } = require('../src/game/podium/throw-grip.ts');
const { Battle } = require('../src/game/podium/battle.ts');

const calm = { phase: 'aim', isTurn: false, won: false, lost: false, pull: 0, aimAngle: 44, windup: 0, flightAge: 99, hitAge: 99, hitZone: 'body', missAge: 99, dodgedAge: 99, incoming: 0, hp: 100, speed: 0, lift: 0, time: 0, hero: 'chai' };
const pose = (patch) => motionTarget({ ...calm, ...patch }).motion;
const cast = ['chai', 'rival', 'scout', 'santa', 'rahul', 'modi'];
/** What an onlooker sees, in comparable sizes: degrees and pixels as they are, 0..1 values times 60. */
const visible = ['lean', 'twist', 'head', 'crouch', 'hop', 'throwTheta', 'throwReach', 'offTheta', 'offReach', 'spin', 'squash', 'legL', 'legR', 'propSpin', 'propToss', 'namaste'];
const seen = (m, k) => {
  const arm = k.startsWith('throw') ? m.throwWeight : k.startsWith('off') ? m.offWeight : 1;
  if (k === 'spin' || k === 'propSpin') return 0.3 * (180 - Math.abs((((m[k] % 360) + 360) % 360) - 180));
  return k.endsWith('Theta') ? m[k] * arm * 0.5 : k.endsWith('Reach') ? m[k] * arm * 60 : ['squash', 'legL', 'legR', 'namaste'].includes(k) ? m[k] * 60 : m[k];
};
/** Average difference between two performances, moment by moment. */
const apart = (a, b) => a.reduce((sum, m, i) => sum + Math.hypot(...visible.map((k) => seen(m, k) - seen(b[i], k))), 0) / a.length;
{
  for (const phase of ['intro', 'aim', 'enemy', 'windup', 'flight', 'impact', 'ended'])
    for (const isTurn of [true, false]) for (const hitZone of ['head', 'body', 'legs']) for (const age of [0, 0.3, 0.9, 99])
      for (const [k, v] of Object.entries(pose({ phase, isTurn, hitZone, hitAge: age, windup: 0.5, flightAge: age, missAge: age }))) assert.ok(Number.isFinite(v), `${phase} ${k}`);
  assert.ok(pose({ hitAge: 0.02, hitZone: 'head' }).head < -30, 'A head hit snaps the head back');
  assert.ok(pose({ hitAge: 0.2, hitZone: 'body' }).lean > 20, 'A body hit folds the fighter forward');
  for (const hero of cast) {
    const legs = (hitZone) => Math.max(...[0.1, 0.2, 0.3, 0.4, 0.5].map((hitAge) => { const m = pose({ hero, hitAge, hitZone }); return m.crouch + 60 * Math.max(m.legL, m.legR); }));
    assert.ok(legs('legs') > legs('head') + 10, `${hero}: a leg hit goes to the legs`);
  }
  assert.equal(pose({ phase: 'impact', lost: true, hitAge: 3 }).fall > 0.99, true, 'The loser ends on the ground');
  assert.equal(pose({ phase: 'impact', won: true }).fall, 0);
  assert.ok(pose({ phase: 'aim', isTurn: true, pull: 1 }).throwReach > pose({ phase: 'aim', isTurn: true }).throwReach, 'A longer pull draws the arm further');
  assert.ok(pose({ phase: 'flight', incoming: 1 }).throwWeight > 0.9, 'The target guards against an incoming object');
  assert.ok(pose({ hp: 10 }).lean > pose({ hp: 100 }).lean + 5, 'Low health looks tired');
  assert.equal(pose({ phase: 'windup', isTurn: true, windup: 1 }).grip, 1, 'The hand reaches the launch point at release');
  for (const hero of cast) {
    for (let time = 0; time < 12; time += 0.05) {
      for (const patch of [{ isTurn: true }, {}, { phase: 'enemy' }, { phase: 'ended', won: true }, { phase: 'intro', enterAge: time - 1 }, { phase: 'impact', lost: true, hitAge: time }]) {
        const m = pose({ ...patch, hero, time });
        for (const [k, v] of Object.entries(m)) assert.ok(Number.isFinite(v), `${hero} ${k}`);
        assert.ok(Math.abs(m.squash) < 0.4 && m.legL >= 0 && m.legR >= 0 && m.legL <= 1 && m.legR <= 1 && m.hop >= 0, `${hero}: moves stay in range`);
      }
    }
    // Two jokes in turn, with a quiet moment after each.
    const busy = (from) => { const all = Array.from({ length: 46 }, (_, i) => pose({ hero, time: from + i / 20 })); return Math.max(...visible.map((k) => Math.max(...all.map((m) => m[k])) - Math.min(...all.map((m) => m[k])))); };
    for (const round of [0, 6]) assert.ok(busy(round + 0.05) > 3 * busy(round + 2.6), `${hero} jokes now and then, not all the time`);
    assert.ok(apart([pose({ hero, time: 1.2 })], [pose({ hero, time: 7.2 })]) > 12, `${hero} knows two jokes`);
    // Personal moves must never disturb the pulling hand or the throw itself.
    for (const part of ['throwWeight', 'throwTheta', 'throwReach', 'grip', 'propSpin', 'propToss']) for (const pull of [0.1, 0.5, 1]) assert.equal(pose({ isTurn: true, hero, time: 1, pull })[part], pose({ isTurn: true, time: 1, pull })[part]);
    assert.deepEqual(pose({ phase: 'windup', isTurn: true, hero, time: 1, windup: 1 }), pose({ phase: 'windup', isTurn: true, time: 1, windup: 1 }));
  }
  assert.equal(new Set(cast.map((hero) => JSON.stringify(pose({ phase: 'ended', won: true, hero, time: 1 })))).size, 6, 'Every winner has a dance');
  assert.ok(pose({ phase: 'intro', enterAge: -1 }).hop > 800 && pose({ phase: 'intro', enterAge: 0.45 }).hop < 1, 'Fighters drop in and land');
  const turned = { ...restMotion, spin: 719 };
  followMotion(turned, { ...restMotion }, 30, 1 / 60);
  assert.ok(turned.spin >= 719 && turned.spin <= 720, 'A finished turn does not unwind');
  const slow = { ...restMotion }, fast = { ...restMotion }, goal = { ...restMotion, lean: 20 };
  for (let i = 0; i < 6; i++) followMotion(slow, goal, 12, 1 / 60);
  for (let i = 0; i < 12; i++) followMotion(fast, goal, 12, 1 / 120);
  assert.ok(Math.abs(slow.lean - fast.lean) < 1e-9, 'Motion speed is the same at 60 and 120 Hz');
  {
    // Every moment of a match, performed by all six: no two fighters may look alike in any of them.
    const film = (from, to, patch) => (hero) => Array.from({ length: 24 }, (_, i) => { const age = from + ((to - from) * i) / 23; return pose({ hero, time: 3 + age, ...patch(age) }); });
    const moments = {
      falling: film(0.05, 0.4, (enterAge) => ({ phase: 'intro', enterAge })), landing: film(0.47, 0.8, (enterAge) => ({ phase: 'intro', enterAge })),
      greeting: film(0, 2, () => ({ phase: 'intro' })), 'first joke': film(0.3, 2.1, (time) => ({ time })), 'second joke': film(6.3, 8.1, (time) => ({ time })),
      aiming: film(0, 1, (age) => ({ isTurn: true, pull: 0.5 + age / 2 })), windup: film(0.2, 0.75, (windup) => ({ phase: 'windup', isTurn: true, windup })),
      'follow-through': film(0.1, 0.6, (flightAge) => ({ phase: 'flight', isTurn: true, flightAge })), guard: film(0.6, 1, (incoming) => ({ phase: 'flight', incoming })),
      miss: film(0.2, 0.8, (missAge) => ({ phase: 'impact', isTurn: true, missAge })), dodge: film(0.2, 0.8, (dodgedAge) => ({ phase: 'impact', dodgedAge })),
      'head hit': film(0.1, 0.8, (hitAge) => ({ phase: 'impact', hitAge, hitZone: 'head' })), 'body hit': film(0.1, 0.8, (hitAge) => ({ phase: 'impact', hitAge, hitZone: 'body' })), 'leg hit': film(0.1, 0.8, (hitAge) => ({ phase: 'impact', hitAge, hitZone: 'legs' })),
      tired: film(0, 3, (age) => ({ hp: 8, time: 2.5 + age })), fall: film(0.4, 2.4, (hitAge) => ({ phase: 'impact', lost: true, hitAge })), victory: film(0, 4, (time) => ({ phase: 'ended', won: true, time })),
    };
    for (const [what, perform] of Object.entries(moments)) {
      const films = cast.map(perform);
      let closest = [Infinity];
      for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) { const gap = apart(films[a], films[b]); if (gap < closest[0]) closest = [gap, cast[a], cast[b]]; }
      if (process.env.SHOW) console.log(what.padEnd(15), closest[0].toFixed(0), closest[1], closest[2]);
      assert.ok(closest[0] > 12, `${what}: ${closest[1]} and ${closest[2]} look alike (${closest[0].toFixed(1)})`);
    }
    for (const hero of cast) for (let age = 0; age < 4; age += 0.03) for (const hitZone of ['head', 'body', 'legs']) for (const lost of [true, false]) {
      const m = pose({ phase: 'impact', hero, hitZone, hitAge: age, lost });
      for (const [k, v] of Object.entries(m)) assert.ok(Number.isFinite(v), `${hero} ${k}`);
      assert.ok(Math.abs(m.squash) < 0.4 && m.hop >= 0 && m.legL >= 0 && m.legL <= 1 && m.legR >= 0 && m.legR <= 1, `${hero}: hits stay in range`);
      if (lost) assert.equal(m.fall, pose({ phase: 'impact', hitZone, hitAge: age, lost }).fall, 'Everybody lands at the same moment');
    }
    const blinks = Array.from({ length: 1200 }, (_, i) => pose({ phase: 'impact', time: i / 60 }).blink);
    assert.ok(Math.max(...blinks) > 0.9 && blinks.filter((v) => v > 0.1).length < 140, 'Eyes blink briefly');
    assert.ok(pose({ voice: 0.9 }).mouth > 0.8 && pose({}).mouth === 0, 'The mouth follows the voice');
    assert.ok(pose({ hero: 'scout' }).carry === 1 && pose({ hero: 'santa', phase: 'enemy' }).carry === 1, 'Waiting fighters hold their object');
    const { mouthAt } = require('../src/game/podium/voice-mouths.ts');
    for (const file of fs.readdirSync(path.join(root, 'assets/sounds/voices'))) {
      const voice = file.replace('.m4a', ''), loud = Array.from({ length: 200 }, (_, i) => mouthAt(voice, i / 40));
      assert.ok(Math.max(...loud) > 0.7 && loud.every((v) => v >= 0 && v <= 1) && loud[199] === 0, `${voice}: mouth data matches the recording`);
    }
  }
  console.log('PASS 17 moments look different for all six fighters, poses for hits by zone, fall, victory, guard, pull, low health and frame rate');
}
{
  const random = Math.random;
  Math.random = () => 0.5;
  const zone = (up) => {
    const g = new Battle('palace');
    g.turn = 0; g.phase = 'flight';
    g.shot = { x: g.bodies[1].x - 60, y: g.feet(1) - up, vx: 600, vy: 0, age: 1 };
    for (let i = 0; i < 20 && g.phase === 'flight'; i++) g.step(1 / 60, 2);
    return g;
  };
  assert.deepEqual([zone(290).lastHitZone, zone(290).hp[1]], ['head', 66]);
  assert.deepEqual([zone(170).lastHitZone, zone(170).hp[1]], ['body', 74]);
  assert.equal(zone(60).lastHitZone, 'legs');
  assert.ok(zone(290).feedback.startsWith('HEADSHOT'));
  const intro = new Battle('palace');
  for (let i = 0; i < 60; i++) intro.step(1 / 60, 2);
  assert.equal(intro.opponentOffscreen(), false, 'The match opens on the opponent');
  intro.skipIntro();
  for (let i = 0; i < 30; i++) intro.step(1 / 60, 2);
  assert.ok(intro.canAim(), 'A tap skips the opening');
  for (let i = 0; i < 90; i++) intro.step(1 / 60, 2.2);
  assert.ok(intro.opponentOffscreen());
  intro.setAimPull(true, true, 1);
  for (let i = 0; i < 90; i++) intro.step(1 / 60, 2.2);
  assert.equal(intro.opponentOffscreen(), false, 'A full pull zooms out to the opponent');
  Math.random = random;
  console.log('PASS hit zones and damage, opening shot, skip and aim zoom');
}
(async () => {
  const THREE = require('three');
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { FighterRig3D } = require('../src/components/game/fighter-rig-3d.ts');
  const { FighterFace } = require('../src/components/game/fighter-face.ts');
  const { polishHero } = require('../src/components/game/hero-polish.ts');
  const { towardCamera } = require('../src/game/podium/fighter-motion.ts');
  const { buildDidiModel } = require('../src/components/game/didi-model.ts');
  const { buildSantaModel } = require('../src/components/game/santa-model.ts');
  // Skeletons only: drop images, which need a browser to decode.
  const load = (name) => {
    const file = fs.readFileSync(path.join(root, 'assets/models', name)), size = file.readUInt32LE(12);
    const json = JSON.parse(file.subarray(20, 20 + size));
    delete json.images; delete json.textures; json.materials = json.materials.map((m) => ({ name: m.name }));
    const text = Buffer.from(JSON.stringify(json).padEnd(size, ' '));
    const copy = Buffer.concat([file.subarray(0, 20), text, file.subarray(20 + size)]);
    return new Promise((ok, no) => new GLTFLoader().parse(copy.buffer.slice(copy.byteOffset, copy.byteOffset + copy.length), '', ok, no));
  };
  const elder = await load('elder_character.glb'), trump = await load('trump_character.glb');
  const rahul = await load('rahul_character.glb');
  const didi = await load('scout_character.glb'), santa = await load('santa_character.glb'), rivalHead = await load('rival_head.glb');
  {
    // The stored shapes are the ones that the code draws.
    const { buildRivalHead } = require('../src/components/game/rival-head.ts');
    const drawnHead = new THREE.Group();
    buildRivalHead(drawnHead);
    const prop = (hero) => { const mesh = new THREE.Mesh(require('../src/components/game/vertex-parts.ts').mergeParts(require('../src/components/game/drawn-props.ts').propParts[hero]())); mesh.name = 'Prop'; return new THREE.Group().add(mesh); };
    const props = [['present', (await load('props/present.glb')).scene, prop('santa')], ['potato', (await load('props/potato.glb')).scene, prop('rahul')], ['dhokla', (await load('props/dhokla.glb')).scene, prop('modi')]];
    for (const [name, stored, drawn] of [...props, ['didi', didi.scene, buildDidiModel().scene], ['santa', santa.scene, buildSantaModel().scene], ['rival head', rivalHead.scene, drawnHead]]) {
      const parts = (scene) => { const out = []; scene.updateMatrixWorld(true); scene.traverse((o) => { if (o.name) out.push(o); }); return new Map(out.map((o) => [o.name, o])); };
      const have = parts(stored), want = parts(drawn);
      assert.deepEqual([...have.keys()].sort(), [...want.keys()].sort(), `${name}: same parts`);
      for (const [part, o] of want) {
        const other = have.get(part);
        o.matrixWorld.elements.forEach((v, i) => assert.ok(Math.abs(v - other.matrixWorld.elements[i]) < 1e-5, `${name}: ${part} stands in the same place. Run scripts/bake-fighters.cjs`));
        if (!o.isMesh) continue;
        assert.deepEqual(Array.from(other.geometry.index.array), Array.from(o.geometry.index.array), `${name}: same triangles. Run scripts/bake-fighters.cjs`);
        const bone = (mesh, i, k) => mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getComponent(i, k)].name;
        for (const [key, near] of [['position', 1e-6], ['normal', 1e-4], ['color', 1e-6], ['skinWeight', 0.006]]) {
          const a = o.geometry.attributes[key], b = other.geometry.attributes[key];
          if (!a) continue;
          assert.equal(b.count, a.count);
          for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) {
            assert.ok(Math.abs(a.getComponent(i, k) - b.getComponent(i, k)) < near, `${name}: ${part} ${key} ${i} is up to date. Run scripts/bake-fighters.cjs`);
            if (key === 'skinWeight' && a.getComponent(i, k) > 0.01) assert.equal(bone(other, i, k), bone(o, i, k), `${name}: same bone`);
          }
        }
      }
    }
    console.log('PASS stored shapes of Didi, Santa, the head of the rival and three thrown objects match the code that draws them');
  }
  polishHero('chai', elder.scene); polishHero('rival', trump.scene, rivalHead.scene);
  {
    require.extensions['.glb'] ??= (module) => { module.exports = 0; };
    const loadModule = Module._load;
    Module._load = function (request, ...rest) { return request === './load-glb' ? {} : loadModule.call(this, request, ...rest); };
    const { heroSizes } = require('../src/components/game/fighter-model.ts'), { addRahulDetails } = require('../src/components/game/rahul-details.ts');
    Module._load = loadModule;
    const dressed = await load('rahul_character.glb');
    addRahulDetails(dressed.scene);
    for (const [hero, { scene }] of Object.entries({ chai: elder, rival: trump, scout: didi, santa, rahul: dressed, modi: await load('modi_character.glb') })) {
      const box = new THREE.Box3().setFromObject(scene), { height, minY } = heroSizes[hero];
      assert.ok(Math.abs(box.max.y - box.min.y - height) < 2e-4 && Math.abs(box.min.y - minY) < 2e-4, `${hero}: heroSizes says ${height}, ${minY}, measured ${box.max.y - box.min.y}, ${box.min.y}`);
    }
    console.log('PASS the noted height of every fighter is right');
  }
  for (const [name, model, hero] of [['elder', elder, 'chai'], ['rival', trump, 'rival'], ['didi', didi, 'scout'], ['santa', santa, 'santa'], ['rahul', rahul, 'rahul'], ['modi', await load('modi_character.glb'), 'modi']]) {
    // Every face can blink, speak and raise its brows.
    const face = new FighterFace(model.scene), read = (m) => {
      face.show({ ...restMotion, ...m });
      const out = [];
      model.scene.traverse((o) => { if (o.morphTargetInfluences) out.push(...o.morphTargetInfluences); if (o.isBone && ['mouth', 'brows', 'lids'].includes(o.name)) out.push(o.scale.y, o.position.y); });
      return JSON.stringify(out);
    };
    for (const part of ['mouth', 'blink']) assert.notEqual(read({}), read({ [part]: 1 }), `${name}: ${part} moves`);
    if (name !== 'elder') assert.notEqual(read({}), read({ brow: 1 }), `${name}: brows move`);
    if (name === 'rahul') {
      // One body, two outfits in one file: each look on its own must be light enough.
      const outfits = ['Outfit_Polo', 'Outfit_Kurta'].map((piece) => model.scene.getObjectByName(piece));
      const heavy = Math.min(...outfits.map(({ geometry }) => geometry.index.count));
      outfits.find(({ geometry }) => geometry.index.count === heavy).removeFromParent();
    }
    if (name === 'rahul' || name === 'modi') {
      for (const clip of ['Idle', 'Walk', 'Talk', 'Gesture_Wave']) assert.ok(model.animations.some((a) => a.name === clip), `${name}: ${clip} clip`);
      // The stumbling walk lends the legs only for a moment: standing must take every bone back.
      const stands = new Set(model.animations.find((a) => a.name === 'Idle').tracks.map((track) => track.name));
      for (const clip of model.animations) for (const { name: track } of clip.tracks) assert.ok(stands.has(track), `${name}: Idle also holds ${track}`);
      model.scene.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        const w = o.geometry.attributes.skinWeight;
        for (let i = 0; i < w.count; i++) assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 0.02, `${name}: ${o.name} corner ${i} follows the skeleton`);
      });
    }
    let triangles = 0;
    model.scene.traverse((o) => { if (o.isMesh) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    assert.ok(triangles < 24000, `${name}: ${triangles} triangles is too heavy for phones`);
    const box = new THREE.Box3().setFromObject(model.scene), scale = 315 / (box.max.y - box.min.y);
    const space = new THREE.Group(), body = new THREE.Group(), inner = new THREE.Group();
    space.add(body); body.add(inner); inner.add(model.scene); body.scale.setScalar(scale); inner.position.y = -box.min.y;
    const mixer = new THREE.AnimationMixer(model.scene), idle = model.animations.find((clip) => clip.name === 'Idle');
    if (idle) mixer.clipAction(idle).play();
    const rig = new FighterRig3D(model.scene, mixer);
    for (const side of [0, 1]) for (const angle of [18, 44, 78]) {
      const facing = side ? -1 : 1, [x, y] = throwOrigin(angle, side, 0, 0), grip = new THREE.Vector3(x, -y, 0);
      inner.rotation.y = facing * (Math.PI / 2 - towardCamera);
      const place = (motion) => {
        rig.animate(1 / 60);
        rig.pose(motion, { space, body, px: 1, facing, throwSide: side ? 'L' : 'R', grip, holding: true });
        return rig.palmPosition(side ? 'L' : 'R', new THREE.Vector3()) && rig.palmPosition(side ? 'L' : 'R', new THREE.Vector3());
      };
      const out = new THREE.Vector3();
      place(pose({ phase: 'windup', isTurn: true, windup: 1, aimAngle: angle, hero }));
      rig.palmPosition(side ? 'L' : 'R', out);
      const miss = Math.hypot(out.x - grip.x, out.y - grip.y);
      assert.ok(miss < 30, `${name} side ${side} angle ${angle}: hand is ${miss.toFixed(0)}px from the launch point`);
      for (const hero of cast) for (let time = 0; time < 5; time += 0.1) place(pose({ phase: 'ended', won: true, hero, time }));
      if (name === 'modi') {
        // Namaste: the palms meet in front of the chest, below the chin, standing as well as lying down.
        for (const patch of [{ strolls: true, enterAge: 2.6, time: 1 }, { phase: 'impact', lost: true, hitAge: 3, time: 1 }, { phase: 'ended', won: true, time: 2.2 }]) {
          const greeting = pose({ hero, ...patch });
          assert.ok(greeting.namaste > 0.95, 'Modi greets');
          place(greeting);
          const left = new THREE.Vector3(), right = new THREE.Vector3(), chin = new THREE.Vector3();
          rig.palmPosition('L', left); rig.palmPosition('R', right);
          model.scene.getObjectByName('head').getWorldPosition(chin);
          assert.ok(left.distanceTo(right) < 16, `Palms are ${left.distanceTo(right).toFixed(0)}px apart`);
          assert.ok(left.y < chin.y && left.y > chin.y - 90, 'Hands are in front of the chest');
        }
      }
      // Repeating one pose must not drift or spin the limbs.
      for (let i = 0; i < 240; i++) place(pose({ hitAge: 0.2, hitZone: 'body' }));
      model.scene.traverse((bone) => assert.ok(Math.abs(bone.quaternion.length() - 1) < 1e-3, `${name}: ${bone.name} stays a valid rotation`));
      place(pose({ phase: 'windup', isTurn: true, windup: 1, aimAngle: angle }));
      const again = new THREE.Vector3();
      rig.palmPosition(side ? 'L' : 'R', again);
      assert.ok(again.distanceTo(out) < 12, `${name}: pose does not accumulate (${again.distanceTo(out).toFixed(1)}px)`);
    }
    console.log(`PASS ${name}: throwing hand meets the launch point on both sides, no drift`);
  }
  for (const [name, tall] of [['chai_cup', 0.48], ['briefcase', 0.68], ['flower_pot', 0.8]]) {
    const { scene } = await load(`props/${name}.glb`), meshes = [];
    scene.traverse((o) => { if (o.isMesh) meshes.push(o); });
    assert.equal(meshes.length, 1, `${name}: one drawing order`);
    assert.ok(meshes[0].geometry.index.count / 3 <= 6000, `${name}: light enough for phones`);
    const box = new THREE.Box3().setFromObject(scene), middle = box.getCenter(new THREE.Vector3());
    assert.ok(Math.abs(box.max.y - box.min.y - tall) < 0.02 && middle.length() < 0.02, `${name}: turns around its middle`);
  }
  console.log('PASS three supplied weapons: one light piece each, right size, turning around the middle');
  assert.ok(throwGrip(18)[1] < throwGrip(78)[1]);
  const { animals } = require('../src/components/game/animals.ts');
  const { AnimalCrowd } = require('../src/components/game/animal-crowd.ts');
  for (const arena of Object.keys(animals)) {
    const crowd = new AnimalCrowd(arena, 4), one = new THREE.Vector3(1, 1, 1);
    let triangles = 0;
    for (const mesh of crowd.group.children) triangles += (mesh.geometry.index.count / 3) * (mesh.instanceMatrix.count / 4);
    assert.ok(triangles < 5200, `${arena}: ${triangles} triangles for one animal`);
    const seen = new Set();
    for (let t = 0; t < 12; t += 0.25) {
      crowd.begin();
      for (let i = 0; i < 6; i++) crowd.add(new THREE.Vector3(i, 0, 0), new THREE.Euler(), one, t, i / 5);
      crowd.end();
      for (const mesh of crowd.group.children) {
        assert.equal(mesh.count, mesh.instanceMatrix.count, 'Never more copies than there is room for');
        assert.ok(mesh.instanceMatrix.array.every(Number.isFinite), `${arena}: finite positions`);
      }
      seen.add(crowd.group.children[1].instanceMatrix.array.slice(0, 16).join());
    }
    assert.ok(seen.size > 30, `${arena}: the head moves`);
    crowd.begin(); crowd.end();
    assert.ok(crowd.group.children.every((mesh) => !mesh.visible), 'Nothing is drawn when no animal is in view');
    crowd.dispose();
  }
  console.log('PASS six animals move, stay light and are drawn in batches');
})().catch((error) => { console.error(error); process.exitCode = 1; });
{
  const { banter, impactWord } = require('../src/game/podium/banter.ts');
  const { physics } = require('../src/game/podium/rules.ts');
  const random = Math.random;
  Math.random = () => 0.5;
  try {
    const run = (g, done) => { for (let i = 0; i < 1500 && !done(); i++) g.step(1 / 60, 2); assert.ok(done(), 'The match moves on'); };
    const ready = (difficulty) => { const g = new Battle('palace', 'scout', difficulty); run(g, () => g.canAim()); return g; };
    const solve = (g) => physics.solve(g.origin(0), 1, g.wind, g.terrain.height, g.target(1));
    const hit = (id) => {
      const g = ready();
      if (id) g.pickSpecial(id);
      const aim = solve(g);
      g.fire(aim.angle, aim.power);
      run(g, () => g.phase === 'impact');
      return g;
    };
    assert.equal(hit().hp[1], 74);
    const giant = hit('giant');
    assert.equal(giant.hp[1], 64, 'Giant adds damage');
    run(giant, () => giant.canAim());
    giant.pickSpecial('giant');
    assert.equal(giant.special, null, 'Each trick works once per match');
    const toggled = ready();
    toggled.pickSpecial('dizzy'); toggled.pickSpecial('dizzy');
    assert.equal(toggled.special, null, 'Choosing a trick again puts it back');
    assert.equal(toggled.specials.dizzy, true);
    const dizzy = hit('dizzy');
    assert.deepEqual([dizzy.hp[1], dizzy.dizzy[1]], [82, true]);
    run(dizzy, () => dizzy.turn === 1 && dizzy.phase === 'flight');
    assert.equal(dizzy.dizzy[1], false, 'Dizziness lasts one throw');
    // Every bouncy throw must still end, and never sink into the ground.
    let bounced = 0, tricks = 0;
    for (let angle = 18; angle <= 78; angle += 6) for (let power = 20; power <= 100; power += 8) {
      const g = ready();
      g.pickSpecial('bouncy');
      g.fire(angle, power);
      run(g, () => {
        if (g.shot) assert.ok(g.shot.y <= g.terrain.height(g.shot.x) + 1 || g.shot.x < 0 || g.shot.x > 3600, 'Bouncing stays above ground');
        return g.phase === 'impact';
      });
      assert.ok(g.bounces <= 2);
      bounced = Math.max(bounced, g.bounces);
      if (g.bounces && g.lastHitSide === 1) tricks++;
    }
    assert.equal(bounced, 2);
    assert.ok(tricks > 0, 'Some bounces reach the opponent');
    const guided = ready();
    guided.pickSpecial('giant');
    assert.deepEqual(guided.guide(), guided.forecast().pts.slice(0, 26), 'The guide matches a giant throw');
    for (const hero of cast) for (const event of ['hello', 'ouch', 'head', 'dizzy', 'oops', 'phew', 'hit', 'win', 'lose']) for (let i = 0; i < 6; i++) assert.ok(banter(hero, event, i).text.length <= 32);
    assert.equal(impactWord('scout', 'head', 1), 'BONK!!');
    console.log(`PASS trick throws: giant, dizzy, bouncy (${tricks} of 121 aims bounce into the opponent), once per match`);
  } finally { Math.random = random; }
}
{
  // The catalog lists pictures, which Node cannot load.
  for (const type of ['.webp', '.png', '.jpg']) require.extensions[type] = (module, file) => { module.exports = file; };
  const { rivalFor } = require('../src/game/podium/catalog.ts');
  const { matchAwards } = require('../src/game/podium/match-awards.ts');
  const { spectatorSpots } = require('../src/game/podium/spectators.ts');
  for (const hero of cast) {
    const met = [0, 1, 2, 3, 4].map((wins) => rivalFor(hero, wins));
    assert.equal(new Set(met).size, 5, 'Every other fighter is met');
    assert.ok(!met.includes(hero), 'Nobody fights themselves');
  }
  const random = Math.random;
  Math.random = () => 0.97;
  try {
    const land = (g, x, y) => { g.turn = 0; g.phase = 'flight'; g.shot = { x: x - 5, y, vx: 300, vy: 600, age: 1 }; for (let i = 0; i < 30 && g.phase === 'flight'; i++) g.step(1 / 60, 2); };
    const g = new Battle('palace', 'santa', 'normal', 'scout');
    assert.deepEqual(g.heroes, ['santa', 'scout']);
    const strike = () => land(g, g.bodies[1].x, g.feet(1) - 180);
    strike(); assert.equal(g.hp[1], 74);
    strike(); assert.equal(g.hp[1], 44, 'The second hit in a row does 4 more');
    assert.equal(g.comic.combo, 2);
    land(g, spectatorSpots[0][0], g.terrain.height(1870) - 20);
    assert.deepEqual([g.combo, g.bestCombo, g.startled, g.startles, g.comic.text], [0, 2, 0, 1, 'MOO!!']);
    strike(); strike();
    assert.equal(g.winner, 0);
    const awards = matchAwards(g);
    assert.equal(awards.stars, 3);
    assert.equal(awards.coins, awards.bonuses.reduce((sum, b) => sum + b.coins, 0));
    const lost = matchAwards({ winner: 1, hp: [0, 100], hits: 0, shots: 4, headshots: 0, trickHits: 0, bestCombo: 0, startles: 0, misses: { ridge: 0, short: 0, far: 3 } });
    assert.deepEqual([lost.stars, lost.coins], [0, 0]);
    assert.ok(lost.tip.includes('less'), 'The tip matches how the player missed');
    assert.equal(matchAwards({ winner: 0, hp: [100, 0], hits: 9, shots: 9, headshots: 9, trickHits: 3, bestCombo: 9, startles: 1, misses: { ridge: 0, short: 0, far: 0 } }).coins, 100, 'Bonuses are capped');
    console.log('PASS rival order, combos, startled animals, stars, bonuses and tips');
  } finally { Math.random = random; }
}
