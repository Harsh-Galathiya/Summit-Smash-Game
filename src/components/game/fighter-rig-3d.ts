import * as THREE from "three";
import type { Motion } from "@/game/podium/fighter-motion";

type Side = "L" | "R";
type Limb = { upper: THREE.Object3D; lower: THREE.Object3D; end: THREE.Object3D };

const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
const pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3(), elbow = new THREE.Vector3();
const goal = new THREE.Vector3(), pole = new THREE.Vector3(), pivot = new THREE.Vector3(), hand = new THREE.Vector3();
const axisX = new THREE.Vector3(), axisY = new THREE.Vector3(), axisZ = new THREE.Vector3();
const axisF = new THREE.Vector3(), axisS = new THREE.Vector3();
const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), qParent = new THREE.Quaternion();
const footQ = [new THREE.Quaternion(), new THREE.Quaternion()];
const footP = [new THREE.Vector3(), new THREE.Vector3()];
const scaleTmp = new THREE.Vector3();
const rad = Math.PI / 180;
/** These cartoon legs are short: a full-size hip drop would read as a deep squat. */
const hipDrop = 0.5;
/** How far a fully lifted knee raises the foot, in game pixels: up and forward. */
const stepUp = 74, stepOut = 46;
/** Hanging arms point this far away from straight down, in radians, so the hands clear the clothes. */
const armsAtRest = 0.3;
/** Faces look a little past the opponent toward the player, in degrees. */
const lookOut = 20;

const placeTmp = new THREE.Vector3(), sizeTmp = new THREE.Vector3();
/** The turn of a bone in the world. Its matrix is already up to date here, so its parents are not worked out again. */
function worldTurn(bone: THREE.Object3D, out: THREE.Quaternion) {
  bone.matrixWorld.decompose(placeTmp, out, sizeTmp);
  return out;
}

/** The children of each bone that lead to a joint used for posing. Fingers and clothes wait until the picture is drawn. */
const joints = new WeakMap<THREE.Object3D, THREE.Object3D[]>();
function findJoints(object: THREE.Object3D): boolean {
  const kept = object.children.filter(findJoints);
  joints.set(object, kept);
  return kept.length > 0 || /^(hips|spine|chest|head|upper_arm|forearm|hand|thigh|shin|foot)/.test(object.name);
}
/** Works out a bone and the joints that hang from it. */
function follow(bone: THREE.Object3D) {
  bone.updateWorldMatrix(false, false);
  const next = joints.get(bone);
  if (next) for (let i = 0; i < next.length; i++) follow(next[i]);
}

/** Turn a bone about a world-space axis, whatever its local axes are. */
function turnWorld(bone: THREE.Object3D, delta: THREE.Quaternion) {
  worldTurn(bone.parent!, qParent);
  bone.quaternion.premultiply(qParent).premultiply(delta).premultiply(qParent.invert());
  follow(bone);
}

/** Two-bone inverse kinematics: put `end` on `target`, bending toward `bend`. */
function reach(limb: Limb, target: THREE.Vector3, bend: THREE.Vector3) {
  pa.setFromMatrixPosition(limb.upper.matrixWorld);
  pb.setFromMatrixPosition(limb.lower.matrixWorld);
  pc.setFromMatrixPosition(limb.end.matrixWorld);
  const a = pa.distanceTo(pb), b = pb.distanceTo(pc);
  v0.subVectors(target, pa);
  const d = Math.max(Math.abs(a - b) * 1.02 + 1e-5, Math.min((a + b) * 0.998, v0.length()));
  v0.normalize();
  v1.copy(bend).addScaledVector(v0, -bend.dot(v0));
  if (v1.lengthSq() < 1e-8) return;
  v1.normalize();
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(0, a * a - along * along));
  elbow.copy(pa).addScaledVector(v0, along).addScaledVector(v1, out);
  v2.subVectors(pb, pa).normalize();
  v3.subVectors(elbow, pa).normalize();
  turnWorld(limb.upper, q0.setFromUnitVectors(v2, v3));
  pb.setFromMatrixPosition(limb.lower.matrixWorld);
  pc.setFromMatrixPosition(limb.end.matrixWorld);
  v2.subVectors(pc, pb).normalize();
  v3.copy(pa).addScaledVector(v0, d).sub(pb).normalize();
  turnWorld(limb.lower, q0.setFromUnitVectors(v2, v3));
}

/**
 * Adds aiming, throwing, hit, fall and victory motion on top of a skeleton's own clips.
 * Works with any model that uses the shared bone names, including the one built in code.
 */
export class FighterRig3D {
  private bones = new Map<string, THREE.Object3D>();
  private saved: { bone: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3 }[] = [];

  private headScale = new THREE.Vector3(1, 1, 1);
  private limbs = new Map<string, Limb | null>();
  /** How far each arm hangs away from the body in the model's own clips, and how relaxed it is now, 0..1. */
  private spread = { L: 0, R: 0 };
  private relaxed = { L: 1, R: 1 };
  private settle = 1;

  constructor(readonly root: THREE.Object3D, readonly mixer: THREE.AnimationMixer) {
    root.traverse((child) => {
      const bone = child.name.replaceAll(".", "");
      if (!(child instanceof THREE.Mesh) && !this.bones.has(bone)) this.bones.set(bone, child);
    });
    findJoints(root);
    const head = this.bones.get("head");
    if (head) this.headScale.copy(head.scale);
    for (const [name, bone] of this.bones) {
      if (/^(hips|spine|chest|head|upper_arm|forearm|hand|thigh|shin|foot|thumb|index|middle|ring|pinky)/.test(name))
        this.saved.push({ bone, q: bone.quaternion.clone(), p: bone.position.clone() });
    }
    root.updateWorldMatrix(true, true);
    for (const side of ["L", "R"] as const) {
      const limb = this.limb("upper_arm", "forearm", "hand", side);
      if (!limb) continue;
      v0.subVectors(limb.end.getWorldPosition(v0), limb.upper.getWorldPosition(v1));
      this.spread[side] = Math.max(0, Math.atan2(Math.hypot(v0.x, v0.z), -v0.y) - armsAtRest);
    }
  }

  private limb(upper: string, lower: string, end: string, side: Side): Limb | null {
    const known = this.limbs.get(upper + side);
    if (known !== undefined) return known;
    const u = this.bones.get(upper + side), l = this.bones.get(lower + side), e = this.bones.get(end + side);
    const limb = u && l && e ? { upper: u, lower: l, end: e } : null;
    this.limbs.set(upper + side, limb);
    return limb;
  }

  /**
   * three.js skips writing a bone whose clip value has not changed, so last frame's additions
   * must be undone first or they would add up and spin the limb.
   */
  animate(dt: number) {
    for (const s of this.saved) { s.bone.quaternion.copy(s.q); s.bone.position.copy(s.p); }
    this.mixer.update(dt);
    this.settle = 1 - Math.exp(-14 * dt);
    for (const s of this.saved) { s.q.copy(s.bone.quaternion); s.p.copy(s.bone.position); }
  }

  /**
   * `space` is the flat game layer, `px` converts game pixels to world units, `facing` is 1 or -1,
   * and `grip` is the launch point in world space.
   */
  pose(m: Motion, options: { space: THREE.Object3D; body: THREE.Object3D; px: number; facing: 1 | -1; throwSide: Side; grip: THREE.Vector3; holding: boolean; /** The left hand rests on the walking stick. */ leaning?: boolean }) {
    const { space, body, px, facing, throwSide, grip, holding, leaning = false } = options;
    this.root.updateWorldMatrix(true, false);
    follow(this.root);
    body.matrixWorld.decompose(v0, q1, scaleTmp);
    axisX.set(facing, 0, 0).applyQuaternion(q1);
    axisY.set(0, 1, 0).applyQuaternion(q1);
    axisZ.set(0, 0, 1).applyQuaternion(worldTurn(space, q1));
    // A spinning body carries its own forward and sideways directions with it.
    if (m.spin) {
      q0.setFromAxisAngle(axisY, facing * m.spin * rad);
      axisX.applyQuaternion(q0);
      axisZ.applyQuaternion(q0);
    }

    const hips = this.bones.get("hips");
    const legs = [this.limb("thigh", "shin", "foot", "L"), this.limb("thigh", "shin", "foot", "R")];
    if (hips?.parent && (m.crouch > 0.3 || m.legL > 0.01 || m.legR > 0.01)) {
      legs.forEach((leg, i) => {
        if (!leg) return;
        footP[i].setFromMatrixPosition(leg.end.matrixWorld);
        worldTurn(leg.end, footQ[i]);
        const lift = i ? m.legR : m.legL;
        footP[i].addScaledVector(axisY, lift * stepUp * px).addScaledVector(axisX, lift * stepOut * px);
      });
      hips.getWorldPosition(v0).addScaledVector(axisY, -m.crouch * hipDrop * px).addScaledVector(axisX, -m.crouch * 0.15 * px);
      hips.position.copy(hips.parent.worldToLocal(v0));
      follow(hips);
      legs.forEach((leg, i) => {
        if (!leg) return;
        reach(leg, footP[i], pole.copy(axisX).addScaledVector(axisY, 0.1));
        worldTurn(leg.end.parent!, qParent);
        leg.end.quaternion.copy(qParent.invert().multiply(footQ[i]));
        follow(leg.end);
      });
    }

    const spine = this.bones.get("spine"), chest = this.bones.get("chest"), head = this.bones.get("head");
    if (spine) turnWorld(spine, q0.setFromAxisAngle(axisZ, -facing * m.lean * 0.5 * rad));
    if (chest) {
      q0.setFromAxisAngle(axisZ, -facing * m.lean * 0.5 * rad);
      turnWorld(chest, q0.premultiply(q1.setFromAxisAngle(axisY, -facing * m.twist * rad)));
    }
    if (head) {
      head.scale.copy(this.headScale).multiplyScalar(1 + m.headSwell);
      // Keep looking ahead while the body leans and twists.
      q0.setFromAxisAngle(axisZ, -facing * (m.head - m.lean * 0.6) * rad);
      turnWorld(head, q0.premultiply(q1.setFromAxisAngle(axisY, facing * (m.twist * 0.8 - lookOut * (1 - Math.min(1, m.fall))) * rad)));
    }

    // Arms hang loosely with bent elbows instead of standing away from the body.
    axisF.set(0, 0, 1).applyQuaternion(worldTurn(this.root, q1));
    axisS.set(1, 0, 0).applyQuaternion(q1);
    for (const side of ["L", "R"] as const) {
      const limb = this.limb("upper_arm", "forearm", "hand", side);
      this.relaxed[side] += ((side === "L" && leaning ? 0 : 1) - this.relaxed[side]) * this.settle;
      if (!limb || !this.spread[side]) continue;
      turnWorld(limb.upper, q0.setFromAxisAngle(axisF, (side === "L" ? -1 : 1) * this.spread[side] * this.relaxed[side]));
      turnWorld(limb.lower, q0.setFromAxisAngle(axisS, -0.38 * this.relaxed[side]));
    }

    const offSide: Side = throwSide === "L" ? "R" : "L";
    this.arm(throwSide, m.throwWeight, m.throwTheta, m.throwReach, m.grip, grip, px, 1, 14 + 36 * Math.min(1, Math.max(0, m.carry)));
    this.arm(offSide, m.offWeight, m.offTheta, m.offReach, 0, grip, px, -1, 14);
    if (m.namaste > 0.01) this.pray(m.namaste);
    if (holding) this.curl(throwSide);
  }

  /** Both palms meet in front of the chest, fingers up. */
  private pray(weight: number) {
    const left = this.limb("upper_arm", "forearm", "hand", "L"), right = this.limb("upper_arm", "forearm", "hand", "R"), chest = this.bones.get("chest");
    if (!left || !right || !chest) return;
    // Leaning, bowing and lying down: the greeting stays in front of the body.
    axisY.set(0, 1, 0).applyQuaternion(worldTurn(chest, q1)).normalize();
    axisF.set(0, 0, 1).applyQuaternion(worldTurn(this.root, q1));
    axisF.addScaledVector(axisY, -axisF.dot(axisY)).normalize();
    axisS.crossVectors(axisY, axisF);
    for (const [limb, sign] of [[left, 1], [right, -1]] as const) {
      pivot.setFromMatrixPosition(left.upper.matrixWorld).lerp(v3.setFromMatrixPosition(right.upper.matrixWorld), 0.5);
      hand.setFromMatrixPosition(limb.end.matrixWorld);
      pb.setFromMatrixPosition(limb.lower.matrixWorld);
      const length = v3.setFromMatrixPosition(limb.upper.matrixWorld).distanceTo(pb) + pb.distanceTo(hand);
      goal.copy(pivot).addScaledVector(axisF, 0.44 * length).addScaledVector(axisY, -0.27 * length).addScaledVector(axisS, sign * 0.045 * length);
      goal.lerpVectors(hand, goal, weight);
      reach(limb, goal, pole.copy(axisS).multiplyScalar(sign).addScaledVector(axisY, -0.8));
      // Fingers up, then turn the hand until the palm looks at the other one.
      worldTurn(limb.end, q1);
      v0.set(0, 1, 0).applyQuaternion(q1);
      v1.copy(axisY).addScaledVector(axisF, 0.18).addScaledVector(axisS, -sign * 0.1).normalize();
      const turn = new THREE.Quaternion().setFromUnitVectors(v0, v1);
      v2.set(sign * 0.86, 0, 0.5).applyQuaternion(q1).applyQuaternion(turn);
      v3.copy(axisS).multiplyScalar(-sign).addScaledVector(v1, -v1.dot(axisS) * -sign).normalize();
      const angle = Math.atan2(v0.crossVectors(v2, v3).dot(v1), v2.dot(v3));
      turnWorld(limb.end, q0.setFromAxisAngle(v1, angle).multiply(turn).slerp(q1.identity(), 1 - weight));
    }
  }

  private arm(side: Side, weight: number, theta: number, extent: number, gripMix: number, grip: THREE.Vector3, px: number, near: 1 | -1, out: number) {
    const limb = this.limb("upper_arm", "forearm", "hand", side);
    if (!limb || weight < 0.01) return;
    pivot.setFromMatrixPosition(limb.upper.matrixWorld);
    hand.setFromMatrixPosition(limb.end.matrixWorld);
    pb.setFromMatrixPosition(limb.lower.matrixWorld);
    const length = pivot.distanceTo(pb) + pb.distanceTo(hand);
    const a = theta * rad;
    goal.copy(pivot)
      .addScaledVector(axisX, Math.cos(a) * extent * length)
      .addScaledVector(axisY, Math.sin(a) * extent * length)
      // Hold the arms a little away from the face and chest, and further with an object in the hand.
      .addScaledVector(axisZ, near * out * px);
    if (gripMix > 0) {
      // The palm sits past the wrist, so aim the wrist short of the launch point.
      v3.subVectors(grip, pivot).normalize();
      v2.copy(grip).addScaledVector(v3, -this.palm(limb.end));
      goal.lerp(v2, gripMix);
    }
    goal.lerpVectors(hand, goal, weight);
    pole.copy(axisY).multiplyScalar(-1).addScaledVector(axisX, -0.55).addScaledVector(axisZ, near * 0.35);
    reach(limb, goal, pole);
  }

  private palm(handBone: THREE.Object3D) {
    return 0.075 * handBone.getWorldScale(scaleTmp).y;
  }

  /** World position of the closed hand's centre. */
  palmPosition(side: Side, out: THREE.Vector3) {
    const bone = this.bones.get("hand" + side);
    if (!bone) return false;
    bone.localToWorld(out.set(0, 0.075, 0));
    return true;
  }

  private curl(side: Side) {
    // The knuckle line of both supplied hands, mirrored for the left.
    const mirror = side === "R" ? 1 : -1;
    v0.set(0.5 * mirror, 0, 0.86).normalize();
    for (const finger of ["index", "middle", "ring", "pinky"]) {
      for (let joint = 1; joint <= 3; joint++) {
        const bone = this.bones.get(finger + joint + side);
        bone?.quaternion.multiply(q0.setFromAxisAngle(v0, mirror * (joint === 1 ? 65 : 75) * rad));
      }
    }
    for (let joint = 1; joint <= 2; joint++)
      this.bones.get("thumb" + joint + side)?.quaternion.multiply(q0.setFromAxisAngle(v0, mirror * 28 * rad));
  }
}
