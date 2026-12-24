// Joint spring rig: settles, follows through, reacts to knockback, stays finite and
// behaves the same at 60 Hz and 120 Hz display rates.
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
const { actorPoseTarget, groundPlant, legGeometryFromLayout } = require("../src/game/podium/actor-pose.ts");
const { rotationDegrees } = require("../src/game/podium/rotation.ts");
const { cupPosition, wristRotation, handHeading } = require("../src/game/podium/fighter-rig.ts");
const partLayout = require("../assets/podium/battle/part-layout.json");
const footAnchors = require("../assets/podium/battle/foot-anchors.json");
const legs = {
  chai: legGeometryFromLayout(partLayout.chai, footAnchors.chai),
  rival: legGeometryFromLayout(partLayout.rival, footAnchors.rival),
};
// Lowest sole point below the foot anchor after the actor applies groundPlant (0 = on the ground).
function soleOffset(hero, pose) {
  const g = legs[hero];
  const depth = (a, leg) => {
    const r = (a * Math.PI) / 180;
    return Math.max(leg[0] * Math.sin(r) + leg[2] * Math.cos(r), leg[1] * Math.sin(r) + leg[2] * Math.cos(r));
  };
  return Math.max(depth(pose.legL, g.legL), depth(pose.legR, g.legR)) - g.legL[2] + groundPlant(pose.legL, pose.legR, g);
}
const { JointRig, RIG_JOINTS } = require("../src/game/podium/duel-model.js");

const DT = 1 / 120;
const rest = { torso: 0, head: 0, armL: 0, armR: 0, elbowL: 0, elbowR: 0, wristL: 0, legL: 0, legR: 0, squatY: 0 };
const standing = () => ({ x: 500, lift: 0, vx: 0, vy: 0, angle: 0, spin: 0 });
const keys = Object.keys(RIG_JOINTS);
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
function assertSane(pose, label) {
  for (const k of keys) {
    assert.ok(Number.isFinite(pose[k]), `${label}: ${k} is finite`);
    assert.ok(pose[k] >= RIG_JOINTS[k].min - 1e-9 && pose[k] <= RIG_JOINTS[k].max + 1e-9, `${label}: ${k} within limits`);
  }
}

{
  const rig = new JointRig();
  const body = standing();
  rig.snap({ ...rest, legL: 8, legR: -8 }, body);
  let sawSubnormal = false;
  for (let i = 0; i < 120 * 90; i++) {
    rig.step(DT, rest, body, 1);
    for (const angle of Object.values(rig.pose())) {
      if (angle !== 0 && Math.abs(angle) < 2.2250738585072014e-308) sawSubnormal = true;
      assert.match(rotationDegrees(angle), /^-?\d+(\.\d+)?deg$/, "Long idle never sends scientific notation to native transforms");
    }
  }
  assert.ok(sawSubnormal, "The regression actually exercises subnormal angles from settled joint springs");
  console.log("PASS 90-second idle reproduces tiny spring angles and keeps native rotations safe");
}

{
  const rig = new JointRig();
  const body = standing();
  rig.snap(rest, body);
  const target = { ...rest, armL: -120 };
  let peak = 0, settled = 0;
  for (let i = 0; i < 240; i++) {
    rig.step(DT, target, body, 1);
    peak = Math.min(peak, rig.pose().armL);
    if (Math.abs(rig.pose().armL + 120) > 1) settled = (i + 1) * DT;
  }
  assert.ok(Math.abs(rig.pose().armL + 120) < 0.5, "Arm settles on its target");
  assert.ok(Math.abs(rig.joints.armL.w) < 5, "Arm comes to rest");
  assert.ok(peak < -121, "Arm overshoots its target slightly for follow-through");
  assert.ok(peak > -135, "Overshoot stays small, not floppy");
  assert.ok(settled < 0.3, "Arm settles within 0.3 s");
  console.log(`PASS rig settles in ${settled.toFixed(2)}s with follow-through (overshoot ${(-peak - 120).toFixed(1)}°)`);
}

{
  const rig = new JointRig();
  const body = standing();
  rig.snap(rest, body);
  rig.step(DT, rest, body, 1);
  body.vx = -300; // shoved backward
  let minArm = 0, maxLeg = 0;
  for (let i = 0; i < 60; i++) {
    rig.step(DT, rest, body, 1);
    body.vx *= Math.exp(-8 * DT);
    minArm = Math.min(minArm, rig.pose().armL);
    maxLeg = Math.max(maxLeg, Math.abs(rig.pose().legL), Math.abs(rig.pose().legR));
  }
  assert.ok(minArm < -0.75, "Arms trail forward as the body is shoved backward");
  assert.ok(maxLeg < 0.5, "Feet stay planted while sliding on the ground");
  for (let i = 0; i < 300; i++) rig.step(DT, rest, body, 1);
  for (const k of keys) assert.ok(Math.abs(rig.pose()[k]) < 0.5, `${k} returns to its pose after knockback`);
  // The mirrored fighter reacts the same way in its own space.
  const mirrored = new JointRig();
  const other = standing();
  mirrored.snap(rest, other);
  mirrored.step(DT, rest, other, -1);
  other.vx = 300;
  mirrored.step(DT, rest, other, -1);
  assert.ok(mirrored.joints.armL.w < 0, "Facing is respected for the right-hand fighter");
  console.log(`PASS knockback inertia (arm ${minArm.toFixed(1)}°), planted feet and recovery`);
  // A strike plus its knockback: the head snaps back first.
  const struck = new JointRig();
  const victim = standing();
  struck.snap(rest, victim);
  struck.step(DT, rest, victim, 1);
  victim.vx = -340;
  struck.hit(26);
  let minHead = 0;
  for (let i = 0; i < 30; i++) {
    struck.step(DT, rest, victim, 1);
    minHead = Math.min(minHead, struck.pose().head);
  }
  assert.ok(minHead < -2, "The hit impulse alone already moves the head back despite knockback inertia");
  console.log(`PASS direct hit snaps head back (${minHead.toFixed(1)}°)`);
}

{
  const rig = new JointRig();
  const body = standing();
  rig.snap(rest, body);
  rig.step(DT, { ...rest, head: NaN, armR: Infinity }, body, 1);
  rig.step(NaN, rest, body, 1);
  body.vx = NaN;
  rig.step(DT, rest, body, 1);
  body.vx = 0;
  for (let i = 0; i < 10; i++) rig.step(DT, rest, body, 1);
  assertSane(rig.pose(), "bad input");
  console.log("PASS rig ignores non-finite input");
}

{
  const game = new Battle("palace");
  const state = { ...game.poseState(), phase: "aim", turn: 0 };
  const loose = actorPoseTarget({ ...state, pullActive: true, pullValid: true, pullStrength: 0.25 }, { lift: 0 }, 0);
  const full = actorPoseTarget({ ...state, pullActive: true, pullValid: true, pullStrength: 1 }, { lift: 0 }, 0);
  assert.ok(full.armL > loose.armL + 20, "A longer leftward pull draws the screen-left arm back");
  assert.ok(full.elbowL < loose.elbowL - 20, "The throwing elbow bends naturally with the pull");
  assert.ok(Math.abs(full.armR) < 30, "The screen-right arm only balances the throw");
  const idle = actorPoseTarget({ ...state, pullActive: false, pullValid: false, pullStrength: 0 }, { lift: 0 }, 0);
  const invalid = actorPoseTarget({ ...state, pullActive: true, pullValid: false, pullStrength: 1 }, { lift: 0 }, 0);
  assert.equal(invalid.armL, idle.armL, "A forward/invalid drag does not wind up the hand");
  assert.equal(invalid.elbowL, idle.elbowL, "An invalid drag leaves the elbow relaxed");
  assert.ok(full.squatY > loose.squatY, "A longer pull sinks the stance");
  game.setAimPull(true, true, NaN);
  assert.equal(game.aimPull.strength, 0);
  game.setAimPull(false, true, 1);
  assert.deepEqual(game.aimPull, { active: false, valid: false, strength: 0 });
  console.log("PASS live pull drives the thrower's target pose");
}

{
  const rig = new JointRig();
  const body = standing();
  rig.snap({ ...rest, armL: 152 }, body);
  rig.step(DT, { ...rest, armL: 210 }, body, 1);
  assert.ok(rig.joints.armL.w > 0, "Release continues over the shoulder instead of rewinding");
  for (let i = 0; i < 120; i++) rig.step(DT, { ...rest, armL: 365 }, body, 1);
  assert.ok(Math.abs(rig.pose().armL - 5) < 0.5, "Follow-through wraps into rest without a full reverse turn");
  console.log("PASS overarm release and circular shoulder recovery");
}

{
  for (const side of [0, 1]) {
    for (const angle of [18, 44, 78]) {
      const game = new Battle("palace");
      game.phase = side ? "enemy" : "aim";
      game.turn = side;
      for (let i = 0; i < 40; i++) game.step(DT, 16 / 9);
      // Keep the CPU out of its automatic firing phase for this pose check.
      game.phase = side ? "enemy" : "aim";
      assert.ok(game.fire(angle, 80));
      const state = game.poseState();
      const start = actorPoseTarget(state, game.bodies[side], side);
      for (const key of keys) assert.equal(start[key], game.windupStart[key], `${key}: windup starts at the live pose`);
      const end = actorPoseTarget({ ...state, clock: 0 }, game.bodies[side], side);
      const release = actorPoseTarget({ ...state, phase: "flight", flightAge: 0 }, game.bodies[side], side);
      for (const key of keys)
        assert.ok(Math.abs(end[key] - release[key]) < 1e-9, `${key}: windup and release connect on side ${side}, angle ${angle}`);
    }
  }
  console.log("PASS continuous windup/release for both facings and low/high aim");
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
        const aimPose = game.pose(side);
        assert.ok(Math.abs(aimPose.head) <= 6.1, 'Aim gaze stays near level at every launch angle');
        // In the supplied hanging hand, the thumb is 20px to the right and
        // 19px above the fingertips. With the stabilized wrist it stays above
        // the fingers, including after the entire fighter is mirrored.
        const heading = handHeading(aimPose) * Math.PI / 180;
        assert.ok(Math.abs(wristRotation(aimPose)) <= 65, 'The wrist stays within its anatomical bend limit');
        assert.ok(20 * Math.sin(heading) - 19 * Math.cos(heading) < -10, 'Thumb points upward while holding the cup');
        game.enemyAimAngle = angle;
        const forecastOrigin = game.origin(side);
        assert.ok(game.fire(angle, 80));
        assert.ok(game.holdingCup(side), 'Cup remains in the hand throughout windup');
        for (let i = 0; i < 120 && game.phase === 'windup'; i++) game.step(DT, 16 / 9);
        assert.equal(game.phase, 'flight');
        assert.ok(!game.holdingCup(side), 'Held cup disappears exactly when the projectile is released');
        const hand = cupPosition(game.heroes[side], game.pose(side), side, game.bodies[side].x, game.feet(side), game.bodies[side].angle);
        for (let axis = 0; axis < 2; axis++) {
          assert.ok(Math.abs(hand[axis] - forecastOrigin[axis]) < 1e-7, 'Rendered grip matches the forecast origin');
          assert.ok(Math.abs(hand[axis] - (axis ? game.shot.y : game.shot.x)) < 1e-7, 'Projectile starts in the visible hand without teleporting');
        }
      }
    }
  }
  console.log('PASS both vector characters/facings: thumb-up grip, stable gaze, cup ownership and exact hand-to-projectile release');
}

{
  for (const hero of ["chai", "rival"]) {
    assert.equal(legs[hero].legL[2], legs[hero].legR[2], `${hero} hips are level`);
    assert.equal(groundPlant(0, 0, legs[hero]), 0, `${hero} rest pose is not shifted`);
    for (const [l, r] of [[14, -14], [-14, 14], [6, -8], [25, 0], [0, -25]]) {
      assert.ok(Math.abs(soleOffset(hero, { legL: l, legR: r })) < 1e-9, `${hero} lowest sole on the ground at ${l}/${r}`);
    }
  }
  console.log("PASS feet: rest pose unshifted, lowest sole planted for any leg spread");
}

const originalRandom = Math.random;
Math.random = () => 0.5;
try {
  const run = (frameDt) => {
    const game = new Battle("palace");
    let maxHeadOffset = 0, preHit = null, minHeadAfter = Infinity, minTorsoAfter = Infinity, peakAt = 0;
    const offsets = [];
    let frames = 0;
    const until = (cond) => {
      for (let i = 0; i < 6000 && !cond(); i++) {
        game.step(frameDt, 16 / 9);
        frames++;
        for (const side of [0, 1]) {
          assertSane(game.pose(side), `frame ${frames} side ${side}`);
          if (game.bodies[side].lift === 0) {
            const off = soleOffset(side ? "rival" : "chai", game.pose(side));
            assert.ok(Math.abs(off) < 1e-6, `frame ${frames} side ${side}: grounded feet neither float nor sink (${off})`);
          }
        }
        if (game.lastHitSide === 1 && game.lastHitAge < 1) {
          preHit ??= { head: game.pose(1).head, torso: game.pose(1).torso };
          const pose = game.pose(1);
          if (pose.head < minHeadAfter) { minHeadAfter = pose.head; peakAt = game.lastHitAge; }
          minTorsoAfter = Math.min(minTorsoAfter, pose.torso);
          offsets.push(pose.head - preHit.head);
          const target = actorPoseTarget(game.poseState(), game.bodies[1], 1);
          maxHeadOffset = Math.max(maxHeadOffset, Math.abs(pose.head - target.head));
        } else if (game.phase === "flight" && game.turn === 0) {
          preHit = null;
        }
      }
    };
    until(() => game.canAim());
    const aim = physics.solve(game.origin(0), 1, game.wind, game.terrain.height, game.target(1));
    assert.ok(game.fire(aim.angle, aim.power));
    until(() => game.phase === "impact");
    assert.equal(game.lastHitSide, 1, "The test throw lands");
    const hitTime = game.animTime;
    until(() => game.animTime >= hitTime + 0.5 - 1e-9);
    const snapshot = { x: game.bodies[1].x, pose: game.pose(1), time: game.animTime };
    until(() => game.phase === "ended" || game.turnNumber > 6);
    // Head recoil: how often it swings back through its pre-hit angle (floppiness).
    let rebounds = 0, sign = 0;
    for (const o of offsets) { if (Math.abs(o) < 1) continue; const g = Math.sign(o); if (sign && g !== sign) rebounds++; sign = g; }
    return { snapshot, maxHeadOffset, recoil: { head: minHeadAfter - preHit.head, torso: minTorsoAfter - preHit.torso, peakAt, rebounds, final: offsets.at(-1) } };
  };
  const at60 = run(1 / 60);
  const at120 = run(1 / 120);
  const { recoil } = at60;
  assert.ok(recoil.head < -8, "A direct hit throws the head back");
  assert.ok(recoil.torso < -5, "A direct hit pushes the chest back, not forward");
  assert.ok(recoil.peakAt < 0.15, "The recoil is a snap, not a slow lean");
  assert.ok(recoil.rebounds <= 1, "The head does not wobble after the hit");
  assert.ok(Math.abs(at60.snapshot.time - at120.snapshot.time) < 0.02, "Snapshots compare the same moment");
  assert.ok(Math.abs(at60.snapshot.x - at120.snapshot.x) < 3, "Knockback distance matches at 60 Hz and 120 Hz");
  for (const k of keys) {
    assert.ok(Math.abs(at60.snapshot.pose[k] - at120.snapshot.pose[k]) < 3, `${k} matches at 60 Hz and 120 Hz`);
  }
  console.log(`PASS full duel: head back ${recoil.head.toFixed(1)}° and chest back ${recoil.torso.toFixed(1)}° in ${recoil.peakAt.toFixed(2)}s, ${recoil.rebounds} rebound, same motion at 60/120 Hz`);
} finally {
  Math.random = originalRandom;
}
