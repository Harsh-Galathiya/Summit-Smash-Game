import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { sweep, type Part } from "./vertex-parts";

const tube = (top: number, bottom: number, height: number, paint: string, at: number[], turn?: number[]): Part =>
  ({ geometry: new THREE.CylinderGeometry(top, bottom, height, 8), paint, at, turn });

const rounded = (w: number, h: number, d: number, paint: string, at: number[]): Part => ({ geometry: new RoundedBoxGeometry(w, h, d, 2, 0.035), paint, at });

/**
 * The thrown objects that are drawn in code. The game loads the finished shapes from assets/models/props;
 * run scripts/bake-fighters.cjs after a change here.
 */
export const propParts: Record<"santa" | "rahul" | "modi", () => Part[]> = {
  // Rahul's potato: a lumpy one, with eyes and a hopeful little sprout.
  rahul: () => {
    const skin = new THREE.SphereGeometry(0.25, 20, 15), p = skin.attributes.position, n = new THREE.Vector3();
    const lump = (v: THREE.Vector3) => 1 + 0.07 * Math.sin(v.x * 5 + 1) * Math.cos(v.y * 4) + 0.05 * Math.sin(v.z * 6 + v.x * 3);
    const shape = (v: THREE.Vector3) => v.clone().multiplyScalar(0.25 * lump(v)).multiply(new THREE.Vector3(1.3, 0.94, 0.98));
    for (let i = 0; i < p.count; i++) { const at = shape(n.fromBufferAttribute(p, i).normalize()); p.setXYZ(i, at.x, at.y, at.z); }
    skin.computeVertexNormals();
    const eyes = [[0.5, 0.45, 0.75], [-0.6, 0.1, 0.8], [0.1, -0.6, 0.8], [-0.2, 0.75, 0.5], [0.85, -0.2, 0.4], [-0.5, -0.4, -0.75], [0.4, 0.3, -0.85], [-0.85, 0.45, -0.1]];
    return [
      { geometry: skin, soft: true, paint: (at) => (Math.sin(at.x * 31 + at.y * 23) * Math.sin(at.z * 29 - at.x * 17) > 0.35 ? "#c48f4e" : "#d9a663") },
      ...eyes.map(([x, y, z]): Part => {
        const v = new THREE.Vector3(x, y, z).normalize(), at = shape(v);
        return { geometry: new THREE.SphereGeometry(0.03, 8, 6), paint: "#8a5a2c", at: [at.x, at.y, at.z], size: [1, 0.55, 0.6] };
      }),
      tube(0.01, 0.016, 0.09, "#8fcf5a", [0.1, 0.265, 0], [0, 0, -0.25]),
      ...[-1, 1].map((i): Part => ({ geometry: new THREE.SphereGeometry(0.036, 8, 6), paint: "#6fbf4a", at: [0.115 + i * 0.036, 0.315, 0], size: [1.2, 0.45, 0.8], turn: [0, 0, i * 0.5] })),
    ];
  },
  // Modi's dhokla: a fat, spongy yellow cube with mustard seeds, coriander, coconut and a green chilli on top.
  modi: () => {
    const cake = new THREE.BoxGeometry(0.46, 0.34, 0.44, 9, 7, 9), p = cake.attributes.position, round = 0.085, v = new THREE.Vector3(), core = new THREE.Vector3();
    // Round edges, soft steamed sides that bulge, and a top that rises in the middle.
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      core.set(THREE.MathUtils.clamp(v.x, round - 0.23, 0.23 - round), THREE.MathUtils.clamp(v.y, round - 0.17, 0.17 - round), THREE.MathUtils.clamp(v.z, round - 0.22, 0.22 - round));
      v.sub(core).normalize().multiplyScalar(round).add(core);
      const { x, y, z } = v, fat = 1 + 0.09 * (1 - (y / 0.17) ** 2) + 0.012 * Math.sin(x * 23 + y * 31) * Math.sin(z * 27 - y * 19);
      p.setXYZ(i, x * fat, y + (y > 0.1 ? 0.03 * Math.max(0, 1 - (x * x + z * z) * 14) : 0), z * fat);
    }
    cake.computeVertexNormals();
    // Little steam holes on the four sides make it a sponge, not a box.
    const holes = Array.from({ length: 36 }, (_, i): Part => {
      const face = i % 4, k = Math.floor(i / 4), along = (((k * 0.618 + face * 0.29) % 1) - 0.5) * 0.34, up = (((k * 0.755 + face * 0.17) % 1) - 0.5) * 0.23, bulge = 0.09 * (1 - (up / 0.17) ** 2);
      const out = (face % 2 ? 0.22 : 0.23) * (1 + bulge) - 0.002, sign = face < 2 ? 1 : -1, r = 0.012 + ((i * 0.271) % 1) * 0.014;
      return { geometry: new THREE.SphereGeometry(r, 7, 4), paint: i % 3 ? "#d8931f" : "#c47f18", at: face % 2 ? [along, up, sign * out] : [sign * out, up, along], size: face % 2 ? [1.15, 0.8, 0.3] : [0.3, 0.8, 1.15] };
    });
    const speck = (paint: string, x: number, y: number, z: number, r: number, size = [1, 1, 1], turn = [0, 0, 0]): Part => ({ geometry: new THREE.SphereGeometry(r, 7, 5), paint, at: [x, y, z], size, turn });
    return [
      { geometry: cake, soft: true, paint: (at) => (at.y > 0.15 ? "#ffdf5e" : Math.sin(at.x * 61 + at.y * 47) * Math.sin(at.z * 53 - at.y * 39) > 0.45 ? "#e9a92a" : "#fbc93d") },
      ...holes,
      ...[[-0.15, 0.1], [0.02, 0.15], [0.16, 0.12], [-0.08, -0.14], [0.17, -0.1], [-0.17, -0.05], [0.06, -0.16]].map(([x, z]) => speck("#3a2418", x, 0.175, z, 0.014)),
      ...[[-0.12, 0.0, 0.5], [0.13, 0.02, -0.7], [-0.02, 0.09, 1.4], [0.06, -0.09, 0.2]].map(([x, z, a]) => speck("#4fae45", x, 0.177, z, 0.036, [1.2, 0.25, 0.6], [0, a, 0])),
      ...[[-0.06, 0.05], [0.09, 0.08], [0.0, -0.11], [-0.15, -0.12]].map(([x, z]) => speck("#fffdf3", x, 0.176, z, 0.02, [1.4, 0.4, 0.5], [0, x * 20, 0])),
      { geometry: sweep([[-0.13, 0.19, -0.04], [-0.03, 0.225, 0.0], [0.08, 0.225, 0.03], [0.17, 0.205, 0.02]], (t) => 0.034 * Math.sin(Math.PI * (0.16 + t * 0.8)) + 0.004, 10, 8), soft: true, paint: "#38a03c" },
      tube(0.009, 0.013, 0.06, "#8a6a2f", [-0.155, 0.195, -0.045], [0, 0, 1.1]),
    ];
  },
  // Santa's present: green box, gold ribbon and a fat bow.
  santa: () => [
    rounded(0.42, 0.36, 0.42, "#2fa85a", [0, -0.03, 0]), rounded(0.46, 0.11, 0.46, "#3cc26c", [0, 0.16, 0]),
    rounded(0.476, 0.45, 0.1, "#ffd23f", [0, 0, 0]), rounded(0.1, 0.45, 0.476, "#ffd23f", [0, 0, 0]),
    ...[-1, 1].map((i): Part => ({ geometry: new THREE.TorusGeometry(0.075, 0.032, 6, 12), paint: "#ff5d73", at: [i * 0.085, 0.27, 0], turn: [0, 0.3 * i, 0], size: [1.2, 0.85, 1] })),
    { geometry: new THREE.SphereGeometry(0.045, 8, 6), paint: "#ff8c9b", at: [0, 0.25, 0.02] },
  ],
};
