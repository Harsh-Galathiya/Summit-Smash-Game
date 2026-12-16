import layout from "../../../assets/podium/battle/part-layout.json";
import feet from "../../../assets/podium/battle/foot-anchors.json";
import type { RigPose } from "./rules";

export type ArticulatedHero = "chai" | "rival";
export const cupGrip = { offset: [30, 33], size: 48 } as const;
export const armJoints = {
  chai: { armL: { elbow: [46, 194], wrist: [45, 226] }, armR: { elbow: [178, 194], wrist: [178, 226] } },
  rival: { armL: { elbow: [49, 195], wrist: [49, 230] }, armR: { elbow: [180, 195], wrist: [180, 230] } },
} as const;

export function wristRotation(pose: RigPose) {
  "worklet";
  const delta = ((pose.wristL - pose.torso - pose.armL - pose.elbowL) % 360 + 540) % 360 - 180;
  return Math.max(-65, Math.min(65, delta));
}

export function handHeading(pose: RigPose) {
  "worklet";
  return pose.torso + pose.armL + pose.elbowL + wristRotation(pose);
}

function rotate(point: number[], pivot: readonly number[], degrees: number) {
  const a = degrees * Math.PI / 180;
  const x = point[0] - pivot[0], y = point[1] - pivot[1];
  return [pivot[0] + x * Math.cos(a) - y * Math.sin(a), pivot[1] + x * Math.sin(a) + y * Math.cos(a)];
}

/** The same shoulder → elbow → wrist hierarchy used by the native renderer. */
export function cupPosition(hero: ArticulatedHero, pose: RigPose, side: number, x: number, y: number, bodyAngle = 0) {
  const { elbow, wrist } = armJoints[hero].armL;
  const pivots = layout[hero].pivots;
  let point = rotate([wrist[0] + cupGrip.offset[0], wrist[1] + cupGrip.offset[1]], wrist, wristRotation(pose));
  point = rotate(point, elbow, pose.elbowL);
  point = rotate(point, pivots.armL, pose.armL);
  point = rotate(point, pivots.waist, pose.torso);
  const squash = Math.max(-0.04, Math.min(0.06, pose.squatY * 0.008));
  const local = [(point[0] - 130) * (side ? -1 : 1) * (1 + squash * 0.5), (point[1] - feet[hero]) * (1 - squash)];
  const world = rotate(local, [0, 0], bodyAngle);
  return [x + world[0], y + world[1]];
}
