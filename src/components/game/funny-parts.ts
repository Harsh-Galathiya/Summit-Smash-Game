import * as THREE from "three";
import type { HeroId } from "@/game/podium/catalog";
import { mergeParts, type Part } from "./vertex-parts";

const ball = (r: number, paint: string, at: number[], size = [1, 1, 1]): Part => ({ geometry: new THREE.SphereGeometry(r, 10, 8), paint, at, size });
const box = (w: number, h: number, d: number, paint: string, at: number[]): Part => ({ geometry: new THREE.BoxGeometry(w, h, d), paint, at });

/** What tumbles out of a fighter's pockets when they are hit. Sizes are in game pixels. */
const pocketParts: Record<HeroId, () => Part[]> = {
  // A clay cup of chai.
  chai: () => [
    { geometry: new THREE.CylinderGeometry(13, 9, 24, 10), paint: "#c8693a", at: [0, 0, 0] },
    { geometry: new THREE.CylinderGeometry(14, 14, 4, 10), paint: "#e08a52", at: [0, 11, 0] },
    { geometry: new THREE.CylinderGeometry(11, 11, 1, 10), paint: "#8a4a22", at: [0, 13.4, 0] },
  ],
  // A big comb.
  rival: () => [
    box(40, 9, 5, "#1f9fc4", [0, 8, 0]),
    ...Array.from({ length: 7 }, (_, i) => box(3, 16, 4, "#59d3ee", [-17 + i * 5.7, -3, 0])),
  ],
  // A round sweet in a paper case.
  scout: () => [
    ball(13, "#fff3dc", [0, 5, 0]), ball(4, "#7cc35b", [2, 16, 4]),
    { geometry: new THREE.CylinderGeometry(15, 9, 12, 10), paint: "#ff7aa8", at: [0, -6, 0] },
  ],
  // A chocolate-chip cookie.
  santa: () => [
    { geometry: new THREE.CylinderGeometry(17, 17, 7, 14), paint: "#d99a52", at: [0, 0, 0], turn: [Math.PI / 2, 0, 0] },
    ...[[-7, 5], [6, 8], [2, -3], [-6, -8], [9, -6]].map(([x, y]) => ball(3.4, "#5a2f1c", [x, y, 3.4])),
  ],
  // A little box of fries.
  rahul: () => [
    { geometry: new THREE.CylinderGeometry(14, 9, 20, 4), paint: "#e2453c", at: [0, -5, 0], turn: [0, Math.PI / 4, 0], size: [1, 1, 0.7] },
    ...Array.from({ length: 7 }, (_, i) => box(4, 24 + (i % 3) * 5, 4, i % 2 ? "#ffd45c" : "#f7bd3e", [-9 + i * 3, 9, i % 2 ? 2.5 : -2.5])),
  ],
  // A glass of buttermilk with foam and a mint leaf.
  modi: () => [
    { geometry: new THREE.CylinderGeometry(12, 9, 28, 10), paint: "#d8e6ee", at: [0, -2, 0] },
    { geometry: new THREE.CylinderGeometry(12.6, 12.2, 5, 10), paint: "#ffffff", at: [0, 12, 0] },
    ball(6, "#fffdf6", [-3, 15, 1], [1.1, 0.6, 1]), ball(5, "#59b34c", [4, 17, 2], [1.4, 0.4, 0.8]),
  ],
};
export const pocketShape = (hero: HeroId) => mergeParts(pocketParts[hero]());

/** A small round bird, flying toward +x. */
export const birdShape = () => mergeParts([
  ball(12, "#4aa8ff", [0, 0, 0], [1.15, 1, 0.95]), ball(8, "#7cc4ff", [9, 9, 0]),
  { geometry: new THREE.ConeGeometry(4, 10, 6), paint: "#ff8a3c", at: [20, 8, 0], turn: [0, 0, -Math.PI / 2] },
  ball(2.4, "#20130f", [13, 12, 6]), ball(2.4, "#20130f", [13, 12, -6]),
  ball(8, "#2f7fd6", [-3, 5, 12], [1, 0.3, 1.5]), ball(8, "#2f7fd6", [-3, 5, -12], [1, 0.3, 1.5]),
  { geometry: new THREE.ConeGeometry(5, 12, 5), paint: "#2f7fd6", at: [-16, 3, 0], turn: [0, 0, Math.PI / 2] },
]);

/** A bunch of balloons with strings that meet at the origin. */
export function balloonShape() {
  const parts: Part[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  for (const [x, y, z, color] of [[-52, 150, 0, "#ff5d73"], [0, 178, -14, "#ffd23f"], [52, 152, 0, "#4fc3f7"], [-24, 128, 24, "#8bd450"], [27, 126, 24, "#c58bff"]] as const) {
    const end = new THREE.Vector3(x, y - 34, z), length = end.length();
    parts.push(ball(31, color, [x, y, z], [1, 1.18, 1]), ball(7, "#ffffff", [x - 11, y + 14, z + 24], [1, 1.3, 0.5]));
    parts.push({ geometry: new THREE.ConeGeometry(6, 8, 6), paint: color, at: [x, y - 38, z] });
    parts.push({
      geometry: new THREE.CylinderGeometry(1.3, 1.3, length, 4), paint: "#fff7e6",
      place: new THREE.Matrix4().compose(end.clone().multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(up, end.clone().normalize()), new THREE.Vector3(1, 1, 1)),
    });
  }
  return mergeParts(parts);
}
