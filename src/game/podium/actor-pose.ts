// Animated target poses for the articulated fighters. These are the poses each joint
// *wants* to reach; the JointRig springs in duel-model.js add momentum, overshoot and
// reaction to knockback on top, so nothing here needs to fake follow-through.

export type BattlePhase = "intro" | "aim" | "enemy" | "windup" | "flight" | "impact" | "ended";

export type ActorPoseState = {
  phase: BattlePhase;
  turn: number;
  clock: number;
  windupDuration: number;
  flightAge: number;
  aimAngle: number;
  aimPower: number;
  shotAngle: number;
  shotPower: number;
  enemyAimAngle: number;
  enemyAimPower: number;
  winner: number | null;
  lastHitSide: number | null;
  lastHitAge: number;
  time: number;
  /** The player's live slingshot pull: active while a finger is down, valid once it aims backward. */
  pullActive: boolean;
  pullValid: boolean;
  /** Pull length as a fraction of the sling radius, 0..1. */
  pullStrength: number;
};

export type PoseTarget = {
  torso: number;
  head: number;
  armL: number;
  armR: number;
  legL: number;
  legR: number;
  squatY: number;
};

export type PoseBody = { lift: number };

/** Sole corners relative to each hip pivot: [left x, right x, depth below the hip]. */
export type LegGeometry = { legL: [number, number, number]; legR: [number, number, number] };

type PartBox = { left: number; top: number; width: number; height: number };
type FighterLayout = {
  pivots: { legL: number[]; legR: number[] };
  parts: { legL: PartBox; legR: PartBox };
};

export function legGeometryFromLayout(layout: FighterLayout, foot: number): LegGeometry {
  const leg = (key: "legL" | "legR"): [number, number, number] => [
    layout.parts[key].left - layout.pivots[key][0],
    layout.parts[key].left + layout.parts[key].width - layout.pivots[key][0],
    foot - layout.pivots[key][1],
  ];
  return { legL: leg("legL"), legR: leg("legR") };
}

// Depth of a rotated leg's lowest sole corner below its hip (clockwise degrees, y down).
function soleDepth(angle: number, leg: [number, number, number]): number {
  "worklet";
  const r = (angle * Math.PI) / 180;
  const s = Math.sin(r);
  const c = Math.cos(r);
  return Math.max(leg[0] * s + leg[2] * c, leg[1] * s + leg[2] * c);
}

/**
 * Rotating a leg about the hip dips one sole corner and lifts the other foot. This is the
 * vertical shift that puts the lowest sole exactly back on the ground, like shifting weight.
 */
export function groundPlant(legL: number, legR: number, legs: LegGeometry): number {
  "worklet";
  return legs.legL[2] - Math.max(soleDepth(legL, legs.legL), soleDepth(legR, legs.legR));
}

const hitRecoil = 0.5;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const lerp = (from: number, to: number, t: number) => from + (to - from) * t;
// Looking up along the throw: a gentle tilt (-4° at 18°, -11° at 78°) that keeps the
// head seated on the collar.
const aimHead = (angle: number) => -(4 + (angle - 18) * 0.12);

export function actorPoseTarget(pose: ActorPoseState, body: PoseBody, side: number): PoseTarget {
  const t = pose.time + side * 1.9;
  const breathe = Math.sin(t * 2.5);
  let torso = breathe * 1.4;
  let head = -breathe * 1.2;
  let armL = 5 + breathe * 2.5;
  let armR = -6 - breathe * 2.5;
  let legL = 0;
  let legR = 0;
  let squatY = Math.abs(breathe);

  const isTurn = pose.turn === side;

  if (side === 0 && pose.phase === "aim" && isTurn) {
    const angle = pose.aimAngle;
    let powerNorm = (pose.aimPower - 20) / 80;
    if (pose.pullActive) {
      powerNorm = pose.pullValid
        ? clamp((pose.pullStrength - 0.2) / 0.8, 0.15, 1)
        : clamp(pose.pullStrength, 0.1, 0.45);
    } else {
      powerNorm *= 0.65;
    }
    armR = -(72 + angle * 0.85) - powerNorm * 12;
    armL = 14 + powerNorm * 22;
    torso = -(3 + powerNorm * 7 + (angle - 42) * 0.08);
    head = aimHead(angle);
    legL = 2 + powerNorm * 4;
    legR = -(3 + powerNorm * 4);
    squatY = powerNorm * 4.5;
  } else if (side === 1 && pose.phase === "enemy" && isTurn) {
    const searchProg = clamp(1 - pose.clock / 0.36, 0, 1);
    const searchWobble = (1 - searchProg) * Math.sin(pose.time * 7.5) * 6;
    const angle = pose.enemyAimAngle + searchWobble;
    const powerNorm = clamp(0.25 + searchProg * 0.55 * (pose.enemyAimPower / 100), 0.15, 0.9);
    armR = -(72 + angle * 0.85) - powerNorm * 10;
    armL = 14 + powerNorm * 20;
    torso = -(3 + powerNorm * 6 + (angle - 42) * 0.07);
    head = aimHead(angle);
    legL = 2 + powerNorm * 4;
    legR = -(3 + powerNorm * 4);
    squatY = powerNorm * 4;
  } else if (pose.phase === "windup" && isTurn) {
    const dur = Math.max(0.05, pose.windupDuration);
    const u = clamp(1 - pose.clock / dur, 0, 1);
    const e = u * u * (3 - 2 * u);
    const startArmR = -(72 + pose.shotAngle * 0.85) - ((pose.shotPower - 20) / 80) * 10;
    armR = lerp(startArmR, -162, e);
    armL = lerp(22, 42, e);
    torso = lerp(-6, -13, e);
    head = lerp(aimHead(pose.shotAngle), -8, e);
    legL = lerp(4, 7, e);
    legR = lerp(-5, -8, e);
    squatY = 5.5 * e;
  } else if ((pose.phase === "flight" || pose.phase === "impact") && isTurn && pose.flightAge < 0.85) {
    // The release target snaps quickly; the arm spring overshoots it for a natural follow-through.
    const ft = Math.max(0, pose.flightAge);
    const releaseArmR = -(84 + pose.shotAngle * 0.22);
    if (ft <= 0.1) {
      armR = releaseArmR;
      armL = 34;
      torso = 11;
      head = 3;
      legL = 6;
      legR = -8;
      squatY = -4;
    } else {
      const s = clamp((ft - 0.1) / 0.75, 0, 1);
      const settle = s * s * (3 - 2 * s);
      armR = lerp(releaseArmR, -18, settle);
      armL = lerp(34, 8, settle);
      torso = lerp(11, -1, settle);
      head = lerp(3, -4, settle);
      legL = lerp(6, 2, settle);
      legR = lerp(-8, -2, settle);
      squatY = lerp(-4, 0, settle);
    }
  } else if ((pose.phase === "flight" || pose.phase === "impact") && !isTurn) {
    // Bracing while the cup is incoming, held through the impact so the recoil starts from it.
    torso = -3;
    head = -6;
    armR = -16;
    armL = 12;
    legL = 3;
    legR = -4;
    squatY = 1.5;
  }

  if (pose.winner !== null && (pose.phase === "impact" || pose.phase === "ended")) {
    if (pose.winner === side) {
      armR = -148 + Math.sin(pose.time * 8.5) * 10;
      armL = 142 - Math.sin(pose.time * 8.5) * 10;
      head = -8;
      torso = Math.sin(pose.time * 4.2) * 3;
      legL = 4;
      legR = -4;
      squatY = -Math.abs(Math.sin(pose.time * 5.5)) * 7;
    } else {
      torso = 10;
      head = 14;
      armR = -12;
      armL = 10;
      legL = 4;
      legR = -4;
      squatY = 7;
    }
  }

  // Recoil from a hit: head and chest pushed back, arms thrown forward, knees buckle.
  // It peaks at the moment of impact and eases out; the stiff springs turn it into a snap.
  if (pose.lastHitSide === side && pose.lastHitAge < hitRecoil) {
    const u = 1 - pose.lastHitAge / hitRecoil;
    const h = u * u;
    torso -= 8 * h;
    head -= 9 * h;
    armL -= 30 * h;
    armR -= 38 * h;
    legL += 4 * h;
    legR -= 4 * h;
    squatY += 6 * h;
  }

  // Airborne from knockback: arms open a little and the legs part.
  const air = clamp(body.lift / 26, 0, 1);
  if (air > 0.01) {
    const a = air * 0.5;
    armR = lerp(armR, -60, a);
    armL = lerp(armL, 45, a);
    legL = lerp(legL, 14, a);
    legR = lerp(legR, -14, a);
  }

  return { torso, head, armL, armR, legL, legR, squatY };
}
