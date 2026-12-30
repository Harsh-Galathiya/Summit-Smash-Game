import * as THREE from "three";
import type { ArenaId } from "@/game/podium/catalog";
import { mergeParts, sweep, type Paint, type Part } from "./vertex-parts";

type Piece = { at: [number, number, number]; parts: Part[] };
type Pose = { /** Nod, look aside and tilt, in radians. */ head: [number, number, number]; /** Ears or wings, and the tail or arm. */ pair: number; tail: [number, number] };
/** Unit height is about 2, facing the camera, feet at 0. */
type Animal = {
  body: Part[];
  head: Piece;
  /** The right one; the left is the same shape turned around. */
  pair: Piece & { on: "head" | "body" };
  tail: Piece;
  /** What this animal does all day. `t` is seconds. */
  live: (t: number) => Pose;
};

const ball = (r: number, paint: Paint, at: number[], size = [1, 1, 1], turn = [0, 0, 0]): Part => {
  const big = r * Math.max(...size);
  return { geometry: new THREE.SphereGeometry(r, big > 0.42 ? 18 : big > 0.2 ? 12 : big > 0.09 ? 9 : 6, big > 0.42 ? 12 : big > 0.2 ? 8 : big > 0.09 ? 6 : 4), paint, at, size, turn };
};
const tube = (top: number, bottom: number, h: number, paint: Paint, at: number[], turn = [0, 0, 0], sides = 9): Part => ({ geometry: new THREE.CylinderGeometry(top, bottom, h, sides), paint, at, turn });
const cone = (r: number, h: number, paint: Paint, at: number[], turn = [0, 0, 0]): Part => ({ geometry: new THREE.ConeGeometry(r, h, 9), paint, at, turn });
const eyes = (y: number, z: number, gap: number, r = 0.12): Part[] => [-1, 1].flatMap((s) => [
  ball(r, "#ffffff", [s * gap, y, z], [1, 1.1, 0.7]), ball(r * 0.58, "#241a20", [s * gap * 0.93, y, z + r * 0.5], [1, 1.1, 0.6]), ball(r * 0.2, "#ffffff", [s * gap * 0.93 + r * 0.2, y + r * 0.28, z + r * 0.86]),
]);
/** Shapes written in the animal's own space, moved so that the pivot is at zero. */
const piece = (at: [number, number, number], parts: Part[]): Piece =>
  ({ at, parts: parts.map((part) => ({ ...part, place: new THREE.Matrix4().makeTranslation(-at[0], -at[1], -at[2]) })) });
/** Fur in soft tufts: a ball with a gently bumpy surface. */
function wool(r: number, paint: string, at: number[], size = [1, 1, 1]): Part {
  const geometry = new THREE.SphereGeometry(r, r > 0.4 ? 18 : 13, r > 0.4 ? 12 : 9), p = geometry.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.x, v.z), b = Math.asin(Math.max(-1, Math.min(1, v.y / r)));
    v.multiplyScalar(1 + 0.055 * Math.sin(a * 6 + Math.sin(b * 5) * 1.4) * Math.cos(b) * Math.cos(b * 5));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
  return { geometry, paint, at, size };
}
/** One quick move now and then, 0..1. */
const flick = (t: number, every: number, length: number) => { const u = (t % every) / length; return u < 1 ? Math.sin(u * Math.PI) : 0; };

const cream = "#fff7ea", brown = "#8c5a3c", ink = "#2a262e", white = "#ffffff", sun = "#ffa82e", woolly = "#fff3f6", rose = "#ffdfe8";

export const animals: Record<ArenaId, Animal> = {
  // Holy cow with a marigold garland.
  palace: {
    body: [
      ball(0.56, cream, [0, 0.98, -0.28], [1, 0.9, 1.3]),
      // Round patches: balls that only just look out of the coat.
      ball(0.32, brown, [0.32, 1.13, -0.1]), ball(0.36, brown, [-0.27, 1.02, -0.6]), ball(0.22, brown, [0.36, 0.86, -0.72]), ball(0.2, brown, [-0.4, 0.92, 0.02]),
      ball(0.2, "#ffb9b0", [0, 0.54, -0.5], [1, 0.7, 1]),
      ...[-1, 1].flatMap((s) => [0.2, -0.78].flatMap((z) => [tube(0.15, 0.12, 0.55, cream, [s * 0.3, 0.4, z]), tube(0.125, 0.145, 0.16, "#5b4038", [s * 0.3, 0.08, z + 0.01]), ball(0.135, cream, [s * 0.3, 0.2, z], [1, 0.5, 1])])),
      // Marigolds on a string.
      ...Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * Math.PI * 2; return ball(0.105, i % 2 ? "#ffb02e" : "#ff7a2e", [Math.sin(a) * 0.4, 1.12 - Math.cos(a) * 0.16, 0.27 + Math.cos(a) * 0.17]); }),
    ],
    head: piece([0, 1.35, 0.25], [
      ball(0.2, cream, [0, 1.3, 0.15], [1.1, 1.3, 1.2]), ball(0.4, cream, [0, 1.6, 0.42], [1, 1.02, 0.95]), ball(0.3, brown, [0.17, 1.74, 0.47], [0.85, 1, 0.95]), ball(0.28, "#ffb9b0", [0, 1.4, 0.72], [1.15, 0.8, 0.75]),
      ...[-0.11, 0.11].map((x) => ball(0.042, "#a8574f", [x, 1.44, 0.92])), ball(0.12, "#c96a62", [0, 1.29, 0.88], [1, 0.22, 0.4]),
      ...eyes(1.7, 0.73, 0.17, 0.105), ball(0.055, "#d8332f", [0, 1.84, 0.79], [1, 1, 0.5]),
      ...[-1, 1].map((s): Part => ({ geometry: sweep([[s * 0.2, 1.9, 0.4], [s * 0.32, 2.02, 0.4], [s * 0.31, 2.16, 0.43]], (t) => 0.075 * (1 - t) + 0.012, 5, 8), paint: "#f0c65c" })), wool(0.15, brown, [0, 1.98, 0.45], [1.1, 0.7, 1]),
    ]),
    pair: { on: "head", ...piece([0.34, 1.73, 0.35], [ball(0.19, brown, [0.5, 1.7, 0.35], [1.15, 0.6, 0.4], [0, 0, -0.2])]) },
    tail: piece([0, 1.25, -0.95], [{ geometry: sweep([[0, 1.25, -0.95], [0.2, 1.3, -1.05], [0.42, 1.1, -1.05], [0.5, 0.8, -1]], () => 0.035, 8, 6), paint: cream }, ball(0.1, brown, [0.51, 0.72, -1], [0.9, 1.5, 0.9])]),
    // Chews all day and swats flies.
    live: (t) => ({ head: [Math.sin(t * 5) * 0.035 + 0.04, Math.sin(t * 0.7) * 0.2, Math.sin(t * 2.5) * 0.05], pair: flick(t, 2.7, 0.35) * 0.55, tail: [Math.sin(t * 2.2) * 0.45, 0] }),
  },
  // Panda with a bamboo stick.
  "great-wall": {
    body: [
      ball(0.64, white, [0, 0.7, 0], [1, 1.02, 0.94]),
      // The dark band lies over the shoulders and runs down into the arms.
      ball(0.52, ink, [0, 1.06, -0.03], [1.1, 0.42, 0.98]), ball(0.2, ink, [-0.55, 0.86, 0.24], [0.85, 1.7, 0.9], [-0.5, 0, -0.45]), ball(0.13, ink, [-0.46, 0.6, 0.5]),
      ...[-1, 1].flatMap((s) => [ball(0.25, ink, [s * 0.4, 0.2, 0.36], [0.95, 0.9, 1.3], [0, s * 0.25, 0]), ball(0.13, "#6b5f66", [s * 0.45, 0.2, 0.67], [1, 1, 0.4])]), ball(0.12, ink, [0, 0.36, -0.6]),
    ],
    head: piece([0, 1.22, 0], [
      ball(0.54, white, [0, 1.58, 0.05], [1.1, 0.93, 0.97]), ...[-1, 1].map((s) => ball(0.165, ink, [s * 0.215, 1.6, 0.46], [0.9, 1.2, 0.55], [0, s * 0.3, s * 0.45])),
      ...eyes(1.63, 0.545, 0.2, 0.082), ball(0.2, white, [0, 1.42, 0.5], [1.2, 0.85, 0.8]), ball(0.075, ink, [0, 1.49, 0.655], [1.35, 0.85, 0.8]), ball(0.1, "#b9565a", [0, 1.36, 0.635], [1, 0.32, 0.4]),
      ...[-1, 1].map((s) => ball(0.075, "#ffc4cf", [s * 0.38, 1.44, 0.43], [1, 0.7, 0.4])),
    ]),
    pair: { on: "head", ...piece([0.38, 1.95, 0], [ball(0.19, ink, [0.44, 2.03, 0], [1, 1, 0.65])]) },
    // The arm that holds the bamboo.
    tail: piece([0.5, 1.08, 0.1], [
      ball(0.2, ink, [0.56, 0.86, 0.3], [0.85, 1.6, 0.9], [-0.6, 0, 0.35]), ball(0.14, ink, [0.5, 0.72, 0.58]),
      ...Array.from({ length: 5 }, (_, i) => tube(0.062, 0.062, 0.3, i % 2 ? "#7cc048" : "#69b03f", [0.5 + (i - 1.6) * 0.075, 0.76 + (i - 1.6) * 0.29, 0.6], [0, 0, -0.25])), ...Array.from({ length: 4 }, (_, i) => tube(0.074, 0.074, 0.03, "#4f8f34", [0.5 + (i - 1.1) * 0.075, 0.76 + (i - 1.1) * 0.29, 0.6], [0, 0, -0.25])),
      ...[-1, 1].map((s) => ball(0.16, "#8fd457", [0.72 + s * 0.12, 1.58, 0.62], [1, 0.3, 0.2], [0, 0, s * 0.5])),
    ]),
    // Nibbles, then waves the bamboo.
    live: (t) => { const bite = flick(t, 4.2, 1.6); return { head: [bite * 0.12 + Math.sin(t * 14) * 0.03 * bite, bite * 0.3 + Math.sin(t * 0.8) * 0.12, Math.sin(t * 1.3) * 0.08], pair: Math.sin(t * 3) * 0.08, tail: [-bite * 0.35 + Math.sin(t * 1.9) * 0.1, 0] }; },
  },
  // Peacock with an open tail.
  "taj-mahal": {
    body: [
      ball(0.44, "#2457d6", [0, 0.76, 0.05], [0.95, 1.08, 1]), ball(0.3, "#3f86f5", [0, 0.72, 0.28], [0.85, 1.05, 0.75]),
      ...[-0.15, 0.15].flatMap((x) => [tube(0.03, 0.03, 0.34, sun, [x, 0.2, 0.1], [0, 0, 0], 6), ball(0.1, sun, [x, 0.03, 0.17], [0.9, 0.3, 1.4])]),
    ],
    head: piece([0, 1, 0.1], [
      { geometry: sweep([[0, 0.92, 0.08], [0, 1.2, 0.17], [0, 1.46, 0.13], [0, 1.72, 0.15]], (t) => 0.25 - 0.1 * Math.min(1, t * 1.6), 8, 12), paint: "#2f6cf0" }, ball(0.25, "#2f6cf0", [0, 1.76, 0.17]),
      cone(0.08, 0.26, "#f6a72e", [0, 1.71, 0.47], [Math.PI / 2, 0, 0]), ...eyes(1.83, 0.33, 0.12, 0.088),
      ...[-0.13, 0, 0.13].flatMap((x) => [tube(0.013, 0.013, 0.28, "#f6c659", [x * 0.8, 2.1, 0.13], [0, 0, -x * 2.2], 4), ball(0.052, "#3dbb74", [x * 1.35, 2.25, 0.13])]),
    ]),
    pair: { on: "body", ...piece([0.36, 0.95, 0], [ball(0.28, "#1d49b8", [0.44, 0.74, -0.02], [0.35, 1.1, 0.85], [0, 0, 0.2])]) },
    // Eleven long feathers, each a flat leaf with an eye. One flat shape per colour keeps the fan light.
    tail: piece([0, 0.7, -0.25], Array.from({ length: 11 }, (_, i): Part[] => {
      const a = ((i - 5) / 5) * 1.4, place = (far: number, z: number) => ({ at: [Math.sin(a) * far, 0.7 + Math.cos(a) * far, z], turn: [0, 0, -a] });
      const disc = (r: number, tall: number, paint: string, far: number, z: number): Part => ({ geometry: new THREE.CircleGeometry(r, 12), paint, size: [1, tall, 1], ...place(far, z) });
      return [
        { geometry: new THREE.SphereGeometry(0.21, 9, 7), paint: i % 2 ? "#2a9f83" : "#3dbb74", size: [1.02, 3.5, 0.22], ...place(0.92, -0.32 - (i % 2) * 0.05) },
        disc(0.165, 1.2, "#f6c659", 1.42, -0.262), disc(0.115, 1.15, "#25a8c9", 1.43, -0.25), disc(0.066, 1, "#2b3fb8", 1.44, -0.238),
      ];
    }).flat()),
    // Struts with a jerky head and shivers the fan.
    live: (t) => { const shiver = flick(t, 5, 1.4); return { head: [Math.round(Math.sin(t * 2.1)) * 0.09, Math.sin(t * 0.9) * 0.3, 0], pair: shiver * 0.35, tail: [Math.sin(t * 1.1) * 0.07 + Math.sin(t * 38) * 0.02 * shiver, Math.sin(t * 1.6) * 0.06 - shiver * 0.08] }; },
  },
  // Seagull that stole a hot dog.
  "liberty-harbor": {
    body: [
      { geometry: sweep([[0, 0.98, 0.48], [0, 0.9, 0.2], [0, 0.82, -0.2], [0, 0.86, -0.62], [0, 0.94, -0.9]], (t) => 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.84)), 0.7) + 0.02, 14, 16), paint: white },
      ball(0.42, white, [0, 0.95, 0.12], [1, 1, 0.95]), ...[-0.2, 0.2].flatMap((x) => [tube(0.045, 0.045, 0.4, sun, [x, 0.23, 0.05], [0, 0, 0], 7), ...[-1, 0, 1].map((k) => ball(0.05, sun, [x + k * 0.075, 0.035, 0.2 - Math.abs(k) * 0.03], [0.9, 0.6, 2.6], [0, k * 0.4, 0])), ball(0.09, "#ffbd57", [x, 0.03, 0.17], [1.2, 0.25, 1.2])]),
    ],
    head: piece([0, 1.25, 0.12], [
      ball(0.27, white, [0, 1.3, 0.13], [1, 1.2, 1]), ball(0.39, white, [0, 1.65, 0.15], [1, 0.98, 1]), ...eyes(1.77, 0.45, 0.17, 0.115), ...[-1, 1].map((s) => ball(0.13, "#dfe6ee", [s * 0.17, 1.88, 0.42], [1, 0.32, 0.6], [0, 0, s * 0.35])),
      // The beak stays in view above the stolen sausage.
      { geometry: sweep([[0, 1.63, 0.45], [0, 1.63, 0.65], [0, 1.59, 0.83], [0, 1.52, 0.9]], (t) => 0.115 * (1 - t) + 0.018, 7, 9), paint: sun }, ball(0.09, "#f08a1d", [0, 1.52, 0.55], [0.9, 0.5, 1.7]),
      { geometry: new THREE.CapsuleGeometry(0.105, 0.52, 3, 9), paint: "#e9a552", at: [0, 1.43, 0.7], turn: [0, 0, Math.PI / 2] }, { geometry: new THREE.CapsuleGeometry(0.07, 0.74, 3, 9), paint: "#c04a33", at: [0, 1.5, 0.735], turn: [0, 0, Math.PI / 2] },
      { geometry: sweep([[-0.28, 1.56, 0.77], [-0.14, 1.58, 0.8], [0, 1.555, 0.81], [0.14, 1.58, 0.8], [0.28, 1.56, 0.77]], () => 0.018, 10, 5), paint: "#ffd23f" },
    ]),
    pair: { on: "body", ...piece([0.36, 1.15, 0], [ball(0.42, "#a9b6c4", [0.47, 0.88, -0.14], [0.3, 0.72, 1.15], [0.35, 0, 0.14]), ball(0.22, "#3c4450", [0.46, 0.72, -0.56], [0.28, 0.5, 1.25], [0.35, 0, 0.1])]) },
    tail: piece([0, 0.9, -0.8], [ball(0.2, "#e6ecf2", [0, 0.96, -1], [1.1, 0.25, 1.3], [0.3, 0, 0])]),
    // Flaps to keep its balance and swings the prize.
    live: (t) => { const flap = flick(t, 3.4, 1.1); return { head: [Math.sin(t * 2.4) * 0.06, Math.sin(t * 1.2) * 0.28, Math.sin(t * 3) * 0.05], pair: 0.05 + flap * (0.75 + Math.sin(t * 26) * 0.4), tail: [Math.sin(t * 6) * 0.1, 0] }; },
  },
  // Gladiator cat with a red crest.
  colosseum: {
    body: [
      { geometry: new THREE.SphereGeometry(0.53, 20, 14), paint: (_c, _u, v) => (Math.floor(v * 7) % 2 ? "#f4a850" : "#e2873a"), at: [0, 0.68, 0], size: [0.95, 1.06, 0.92] }, ball(0.36, "#fff1dc", [0, 0.68, 0.24], [0.85, 1.1, 0.75]),
      ...[-1, 1].flatMap((s) => [ball(0.17, "#fff1dc", [s * 0.27, 0.13, 0.36], [1, 0.75, 1.3]), ball(0.22, "#e2873a", [s * 0.42, 0.28, 0.08], [0.9, 1.1, 1.3])]),
      // Round shield with a gold rim and boss.
      { geometry: new THREE.CylinderGeometry(0.4, 0.4, 0.07, 22), paint: "#f6c659", at: [-0.5, 0.7, 0.46], turn: [Math.PI / 2, 0, 0.15] }, { geometry: new THREE.SphereGeometry(0.345, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2), paint: "#cf3730", at: [-0.5, 0.7, 0.485], size: [1, 0.36, 1], turn: [Math.PI / 2, 0, 0] }, ball(0.1, "#f6c659", [-0.5, 0.7, 0.61], [1, 1, 0.6]), ball(0.14, "#f2a14a", [0.45, 0.72, 0.38], [0.9, 1.4, 0.9], [-0.7, 0, 0.3]),
      { geometry: new THREE.TorusGeometry(0.33, 0.055, 6, 18), paint: "#b9862b", at: [0, 1.12, 0.05], turn: [Math.PI / 2, 0, 0] },
    ],
    head: piece([0, 1.15, 0.05], [
      ball(0.48, "#f2a14a", [0, 1.5, 0.08], [1.1, 0.94, 0.98]), ball(0.22, "#fff1dc", [-0.09, 1.36, 0.47], [0.85, 0.72, 0.65]), ball(0.22, "#fff1dc", [0.09, 1.36, 0.47], [0.85, 0.72, 0.65]), ball(0.062, "#d9574b", [0, 1.44, 0.62], [1.2, 0.8, 0.8]),
      ...eyes(1.575, 0.49, 0.2, 0.115), ...[-1, 1].flatMap((s) => [0, 1].map((k) => tube(0.011, 0.011, 0.42, white, [s * 0.44, 1.4 - k * 0.09, 0.5], [0, 0, Math.PI / 2 + s * (0.12 - k * 0.22)], 4))),
      // The helmet sits on the brow: open face, cheek guards at the sides, nothing in front of the nose.
      { geometry: new THREE.SphereGeometry(0.54, 22, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), paint: "#dcae45", at: [0, 1.6, 0.05], size: [1.06, 0.9, 1.02], turn: [-0.2, 0, 0] }, { geometry: new THREE.TorusGeometry(0.525, 0.045, 6, 24), paint: "#b9862b", at: [0, 1.72, 0.07], size: [1.05, 1, 1], turn: [Math.PI / 2 - 0.2, 0, 0] },
      ...[-1, 1].map((s) => ball(0.17, "#dcae45", [s * 0.49, 1.42, 0.16], [0.3, 1.45, 0.8])),
      // One proud crest in overlapping plumes.
      ...Array.from({ length: 9 }, (_, i) => { const a = -0.75 + i * 0.27; return ball(0.155, i % 2 ? "#d8332f" : "#f05044", [0, 1.66 + Math.cos(a) * 0.58, 0.02 - Math.sin(a) * 0.6], [0.46, 1.28, 0.78], [-a, 0, 0]); }),
    ]),
    pair: { on: "head", ...piece([0.33, 1.95, 0.05], [cone(0.15, 0.32, "#f2a14a", [0.37, 2.06, 0.08], [0.1, 0, -0.4]), cone(0.08, 0.2, "#ffb9b0", [0.375, 2.05, 0.135], [0.1, 0, -0.4])]) },
    tail: piece([0.25, 0.35, -0.4], [{ geometry: sweep([[0.25, 0.35, -0.4], [0.62, 0.35, -0.45], [0.82, 0.7, -0.42], [0.68, 1.02, -0.4], [0.8, 1.25, -0.38]], (t) => 0.095 - t * 0.02, 14, 9), paint: (_c, _u, v) => (Math.floor(v * 7) % 2 ? "#f4a850" : "#e2873a") }, ball(0.085, "#fff1dc", [0.81, 1.28, -0.38])]),
    // Twitches an ear and swishes the tail, on guard.
    live: (t) => ({ head: [Math.sin(t * 1.4) * 0.05, Math.sin(t * 0.8) * 0.26, Math.sin(t * 1.1) * 0.06], pair: flick(t, 2.3, 0.22) * 0.35, tail: [Math.sin(t * 2.6) * 0.22, Math.sin(t * 1.3) * 0.15] }),
  },
  // Fluffy poodle in a beret.
  "eiffel-tower": {
    body: [
      wool(0.52, woolly, [0, 0.9, -0.02], [1, 1.02, 0.98]), wool(0.3, rose, [0, 1.05, 0.3], [1.05, 0.95, 0.7]),
      ...[-1, 1].flatMap((s) => [tube(0.075, 0.075, 0.4, "#ffe9ee", [s * 0.27, 0.4, 0.22]), wool(0.17, woolly, [s * 0.27, 0.23, 0.24], [1, 0.85, 1]), ball(0.1, "#ffe9ee", [s * 0.27, 0.06, 0.32], [1, 0.6, 1.4]), wool(0.21, woolly, [s * 0.36, 0.3, -0.22])]),
      { geometry: new THREE.TorusGeometry(0.29, 0.06, 6, 18), paint: "#4f7ad6", at: [0, 1.3, 0.08], turn: [Math.PI / 2 - 0.2, 0, 0] }, ball(0.07, "#f6c659", [0, 1.22, 0.4], [1, 1, 0.5]),
    ],
    head: piece([0, 1.3, 0.08], [
      ball(0.36, "#ffe9ee", [0, 1.62, 0.15], [1, 1.02, 0.98]), wool(0.36, woolly, [0, 1.87, 0.04], [1.08, 0.72, 1]), ball(0.2, "#ffe9ee", [0, 1.5, 0.5], [0.85, 0.68, 1.15]), ball(0.08, "#2a1d24", [0, 1.56, 0.72], [1.2, 0.85, 0.8]), ball(0.09, "#e2697a", [0, 1.4, 0.64], [0.8, 0.35, 0.7]), ...eyes(1.72, 0.44, 0.15, 0.1),
      ball(0.42, "#d8332f", [0.1, 2.1, 0.06], [1.1, 0.33, 1.05], [0, 0, -0.2]), ball(0.3, "#b92823", [0.05, 2.02, 0.06], [1.15, 0.24, 1.1], [0, 0, -0.2]), tube(0.026, 0.026, 0.14, "#a8231f", [0.14, 2.28, 0.06], [0, 0, -0.2], 6),
    ]),
    pair: { on: "head", ...piece([0.33, 1.75, 0.08], [wool(0.25, rose, [0.47, 1.47, 0.1], [0.8, 1.45, 0.85])]) },
    tail: piece([0.2, 1, -0.42], [tube(0.045, 0.05, 0.42, "#ffe9ee", [0.36, 1.12, -0.5], [0, 0, -0.95], 7), wool(0.18, woolly, [0.58, 1.27, -0.5])]),
    // Everything bounces, and the tail never stops.
    live: (t) => ({ head: [Math.sin(t * 2.8) * 0.05, Math.sin(t * 0.9) * 0.2, Math.sin(t * 1.7) * 0.11], pair: 0.08 + Math.abs(Math.sin(t * 2.8)) * 0.16, tail: [Math.sin(t * 13) * 0.3, 0] }),
  },
};

export type AnimalShapes = Record<"body" | "head" | "pair" | "tail", THREE.BufferGeometry>;
let latest: { arena: ArenaId; shapes: AnimalShapes } | null = null;
/** The animals of the last match are kept for a rematch. Disposing them only frees graphics memory. */
export function animalShapes(arena: ArenaId): AnimalShapes {
  if (latest?.arena !== arena) latest = { arena, shapes: joinAnimal(arena) };
  return latest.shapes;
}
function joinAnimal(arena: ArenaId): AnimalShapes {
  const { body, head, pair, tail } = animals[arena];
  return { body: mergeParts(body), head: mergeParts(head.parts), pair: mergeParts(pair.parts), tail: mergeParts(tail.parts) };
}
