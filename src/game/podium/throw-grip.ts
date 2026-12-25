/**
 * Where the throwing hand lets go, relative to the fighter's feet, in game pixels:
 * [forward, up]. The guide, the AI, the projectile and the 3D arm all use this one point,
 * so an object always leaves the visible hand.
 */
const shoulderHeight = 222;
const armReach = 100;

export function throwGrip(angle: number): [number, number] {
  const a = ((40 + Math.max(18, Math.min(78, angle)) * 0.4) * Math.PI) / 180;
  return [Math.cos(a) * armReach, shoulderHeight + Math.sin(a) * armReach];
}

export function throwOrigin(angle: number, side: number, x: number, feetY: number, bodyAngle = 0): [number, number] {
  const [forward, up] = throwGrip(angle);
  const a = (bodyAngle * Math.PI) / 180;
  const lx = side ? -forward : forward;
  return [x + lx * Math.cos(a) + up * Math.sin(a), feetY + lx * Math.sin(a) - up * Math.cos(a)];
}
