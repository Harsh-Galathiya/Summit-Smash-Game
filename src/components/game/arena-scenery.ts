import * as THREE from "three";
import type { ArenaId } from "@/game/podium/catalog";
import { mergeParts, placeShapes, type Paint, type Part } from "./vertex-parts";

/** The colours behind the fighters, and what drifts in the wind. */
type ArenaTheme = {
  sky: string;
  far: string;
  near: string;
  sun: string;
  shade: string;
  drift: [string, string];
  lawn?: boolean;
  /** Stones of the path in front: slabs, and the border. */
  path: [string, string, string];
};

export const arenaThemes: Record<ArenaId, ArenaTheme> = {
  palace: { sky: "#8d74f5", far: "#eda068", near: "#c96f4c", sun: "#ffe9c4", shade: "#a5688a", drift: ["#ffb02e", "#ff7a3d"], path: ["#f3bd86", "#e9ab72", "#ffd77a"] },
  "great-wall": { sky: "#8a74fb", far: "#e59a62", near: "#b9684c", sun: "#ffe4c6", shade: "#8f6596", drift: ["#ffb3cf", "#ff86b4"], path: ["#d9b596", "#caa184", "#8f6458"] },
  "taj-mahal": { sky: "#8d77fb", far: "#8fbf4a", near: "#5f9a3c", sun: "#fff0d6", shade: "#a274a8", drift: ["#ff8fc0", "#ffd3e4"], lawn: true, path: ["#fff1e6", "#f3dccf", "#58a99a"] },
  "liberty-harbor": { sky: "#0f92ff", far: "#a9dc34", near: "#5fae2f", sun: "#fff8e0", shade: "#6f8fb8", drift: ["#ffffff", "#ff5a5a"], path: ["#ead9bd", "#dcc7a6", "#b98a62"], lawn: true },
  colosseum: { sky: "#0f8fff", far: "#a5da36", near: "#69ab30", sun: "#fff6da", shade: "#7a8fae", drift: ["#8ed05a", "#d8433b"], path: ["#ecd6a6", "#dcc18c", "#b8935c"], lawn: true },
  "eiffel-tower": { sky: "#8b74fb", far: "#eeae7c", near: "#c67c60", sun: "#ffe8cc", shade: "#94699c", drift: ["#ffc24d", "#ff9f6b"], path: ["#f6d3ae", "#eac197", "#b77d60"] },
};

export const landmarkDepth = -46;

/** Repeatable positions: every match shows the same well-composed view. */
function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const ball = (r: number, paint: Paint, at: number[], size = [1, 1, 1], detail = 1): Part => ({ geometry: new THREE.IcosahedronGeometry(r, detail), paint, at, size });
const smooth = (r: number, paint: Paint, at: number[], size = [1, 1, 1], turn = [0, 0, 0]): Part => ({ geometry: new THREE.SphereGeometry(r, 14, 10), paint, at, size, turn });
const tube = (top: number, bottom: number, h: number, paint: Paint, at: number[], turn = [0, 0, 0], sides = 8): Part => ({ geometry: new THREE.CylinderGeometry(top, bottom, h, sides), paint, at, turn });
const cone = (r: number, h: number, paint: Paint, at: number[], turn = [0, 0, 0], sides = 7): Part => ({ geometry: new THREE.ConeGeometry(r, h, sides), paint, at, turn });
const box = (w: number, h: number, d: number, paint: Paint, at: number[], turn = [0, 0, 0]): Part => ({ geometry: new THREE.BoxGeometry(w, h, d), paint, at, turn });

const leafy = (light: string, dark: string): Paint => (c) => (c.y > 0 ? light : dark);

function bush(light: string, dark: string, flower?: string): Part[] {
  const parts = [
    ball(1, leafy(light, dark), [0, 0.6, 0], [1.25, 0.9, 1]),
    ball(0.75, leafy(light, dark), [1.1, 0.42, 0.1], [1.1, 0.85, 1]),
    ball(0.7, leafy(light, dark), [-1.05, 0.4, 0.15], [1.1, 0.85, 1]),
  ];
  if (flower) for (const [x, y, z] of [[-0.9, 0.95, 0.5], [-0.3, 1.25, 0.6], [0.5, 1.2, 0.6], [1.2, 0.85, 0.6], [0.1, 0.7, 1], [-1.3, 0.45, 0.6]]) parts.push(ball(0.19, flower, [x, y, z], [1, 1, 1], 0));
  return parts;
}

/** A palm leaf that rises, bends over and hangs down, folded along the middle. */
function frond(length: number, rise: number): THREE.BufferGeometry {
  const positions: number[] = [], uvs: number[] = [], index: number[] = [], steps = 6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, x = length * Math.sin(t * 1.35), y = rise * Math.sin(t * Math.PI * 0.9) - t * t * 1.7, w = 0.62 * Math.sin(Math.PI * (0.12 + t * 0.88));
    positions.push(x, y - w * 0.45, -w, x, y, 0, x, y, 0, x, y - w * 0.45, w);
    uvs.push(0, t, 0, t, 1, t, 1, t);
    // Both sides are drawn, because the leaves are seen from below as well.
    if (i < steps) for (const k of [0, 2]) {
      const a = i * 4 + k, b = a + 1, c = a + 4, d = a + 5;
      index.push(a, b, c, b, d, c, a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return geometry;
}

function palm(): Part[] {
  const parts: Part[] = [];
  for (let i = 0; i < 6; i++) parts.push(tube(0.24 - i * 0.015, 0.3 - i * 0.015, 1.1, i % 2 ? "#a9713f" : "#8f5a33", [Math.sin(i * 0.25) * 0.5, 0.5 + i * 1.02, 0], [0, 0, -0.08 * i * 0.6], 7));
  for (let i = 0; i < 9; i++) parts.push({ geometry: frond(i % 2 ? 3.1 : 2.6, i % 2 ? 0.75 : 1.25), paint: (_c, u) => (u > 0.5 ? "#8fd052" : "#549a37"), at: [0.48, 6.05, 0], turn: [0, (i / 9) * Math.PI * 2, 0] });
  for (const x of [-0.1, 0.25]) parts.push(ball(0.24, "#d8892f", [0.45 + x, 5.9, 0.35], [1, 1, 1], 0));
  return parts;
}

const cypress = (): Part[] => [
  tube(0.18, 0.22, 0.8, "#7a4a30", [0, 0.4, 0]),
  ...[[0.8, 1.35], [0.9, 2.3], [0.8, 3.3], [0.64, 4.25], [0.46, 5.1], [0.27, 5.85]].map(([r, y], i) => ball(r, leafy("#5da544", "#33783f"), [i % 2 ? 0.07 : -0.07, y, 0], [1, 1.25, 1])),
];

function blossomTree(): Part[] {
  const pink: Paint = (c) => (c.y > 0.1 ? "#ffc4da" : "#f58db4");
  return [
    tube(0.22, 0.38, 2.4, "#6b3f3c", [0, 1.2, 0]), tube(0.13, 0.2, 1.7, "#6b3f3c", [0.6, 2.6, 0], [0, 0, -0.7]), tube(0.13, 0.2, 1.7, "#6b3f3c", [-0.6, 2.6, 0], [0, 0, 0.7]),
    ball(1.35, pink, [0, 4, 0]), ball(1.05, pink, [1.45, 3.4, 0.1]), ball(1.05, pink, [-1.45, 3.5, 0.1]), ball(0.9, pink, [0.5, 4.8, 0.2]), ball(0.8, pink, [-0.7, 4.7, 0.1]),
  ];
}

/** Round red paper lantern on a post. */
const lantern = (): Part[] => [
  tube(0.09, 0.12, 3.6, "#5b2e2a", [0, 1.8, 0]), box(1.3, 0.12, 0.12, "#5b2e2a", [0.5, 3.5, 0]),
  smooth(0.55, (c) => (Math.abs(c.y) > 0.42 ? "#f6c659" : "#e33d35"), [1, 2.75, 0], [1, 0.95, 1]), tube(0.03, 0.03, 0.5, "#f6c659", [1, 2, 0]),
];

const lamp = (): Part[] => [
  tube(0.3, 0.4, 0.5, "#2b3044", [0, 0.25, 0]), tube(0.1, 0.13, 4, "#2b3044", [0, 2.3, 0]), tube(0.42, 0.26, 0.8, "#ffe28a", [0, 4.65, 0], [0, 0, 0], 6),
  cone(0.55, 0.45, "#2b3044", [0, 5.25, 0], [0, 0, 0], 6), ball(0.1, "#f6c659", [0, 5.55, 0], [1, 1, 1], 0),
];

const column = (height: number): Part[] => [
  box(1.5, 0.35, 1.5, "#d9bd8c", [0, 0.17, 0]), tube(0.52, 0.6, height, (_c, u) => (Math.floor(u * 12) % 2 ? "#f3dfb4" : "#e2c896"), [0, 0.35 + height / 2, 0], [0, 0, 0], 12),
  ...(height > 3.5 ? [box(1.45, 0.4, 1.45, "#f0d9aa", [0, height + 0.55, 0])] : [ball(0.5, "#e2c896", [0.1, height + 0.3, 0], [1, 0.5, 1], 0)]),
];

const banner = (): Part[] => [
  tube(0.08, 0.1, 5, "#8a5a34", [0, 2.5, 0]), box(1.7, 0.1, 0.1, "#8a5a34", [0, 4.7, 0]), ball(0.2, "#f6c659", [0, 5.1, 0], [1, 1, 1], 0),
  box(1.3, 2.4, 0.06, (c) => (Math.abs(c.x) > 0.6 ? "#f6c659" : "#cf3730"), [0, 3.4, 0]), smooth(0.34, "#f6c659", [0, 3.6, 0.05], [1, 1, 0.15]),
];

/** Hot dog cart with a striped umbrella. */
const cart = (): Part[] => [
  box(2.6, 1.1, 1.2, (c) => (c.y > 0.35 ? "#ffe27a" : "#e8443c"), [0, 1.15, 0]), tube(0.42, 0.42, 0.14, "#2b3044", [-0.8, 0.42, 0.66], [Math.PI / 2, 0, 0], 12), tube(0.42, 0.42, 0.14, "#2b3044", [0.8, 0.42, 0.66], [Math.PI / 2, 0, 0], 12),
  tube(0.06, 0.06, 2.6, "#eeeeee", [0, 2.9, 0]), cone(2, 0.9, (_c, u) => (Math.floor(u * 10) % 2 ? "#ffffff" : "#e8443c"), [0, 4.3, 0], [0, 0, 0], 10),
  { geometry: new THREE.CapsuleGeometry(0.2, 1.1, 4, 8), paint: "#e9a552", at: [0, 1.95, 0.3], turn: [0, 0, Math.PI / 2] }, { geometry: new THREE.CapsuleGeometry(0.13, 1.35, 4, 8), paint: "#b8432f", at: [0, 2.08, 0.34], turn: [0, 0, Math.PI / 2] },
];

const cafe = (): Part[] => [
  tube(0.9, 0.9, 0.1, "#fff6e6", [0, 1.3, 0], [0, 0, 0], 12), tube(0.07, 0.07, 3.6, "#7b5341", [0, 1.8, 0]), cone(1.9, 0.9, (_c, u) => (Math.floor(u * 10) % 2 ? "#fff6e6" : "#4f7ad6"), [0, 3.9, 0], [0, 0, 0], 10),
  ...[-1.5, 1.5].flatMap((x) => [tube(0.42, 0.42, 0.1, "#d9574b", [x, 0.8, 0], [0, 0, 0], 10), tube(0.05, 0.05, 0.8, "#7b5341", [x, 0.4, 0]), box(0.08, 0.9, 0.7, "#d9574b", [x * 1.27, 1.25, 0])]),
  { geometry: new THREE.CapsuleGeometry(0.13, 0.9, 4, 8), paint: "#e0a154", at: [0.1, 1.48, 0.2], turn: [0, 0.4, Math.PI / 2] },
];

const topiary = (): Part[] => [
  box(1.1, 0.8, 1.1, "#e7b98c", [0, 0.4, 0]), tube(0.1, 0.1, 1, "#7a4a30", [0, 1.2, 0]), ball(0.95, leafy("#6fb84a", "#418a42"), [0, 2.1, 0]), ball(0.65, leafy("#6fb84a", "#418a42"), [0, 3.35, 0]), ball(0.38, leafy("#6fb84a", "#418a42"), [0, 4.2, 0]),
];

/** Clay pots stacked like a festival gate post, with a marigold string. */
const pots = (): Part[] => [
  smooth(0.75, "#d0663e", [0, 0.62, 0], [1, 0.85, 1]), smooth(0.55, "#e58a4f", [0, 1.6, 0], [1, 0.85, 1]), smooth(0.4, "#d0663e", [0, 2.35, 0], [1, 0.85, 1]),
  { geometry: new THREE.TorusGeometry(0.72, 0.13, 5, 14), paint: "#ffc233", at: [0, 0.85, 0], turn: [Math.PI / 2, 0, 0] }, { geometry: new THREE.TorusGeometry(0.5, 0.11, 5, 12), paint: "#ff8b2e", at: [0, 1.8, 0], turn: [Math.PI / 2, 0, 0] }, ball(0.26, "#7cc048", [0, 2.85, 0], [1, 1, 1], 0),
];

const rock = (light: string, dark: string): Part[] => [ball(0.9, leafy(light, dark), [0, 0.4, 0], [1.3, 0.8, 1], 0), ball(0.5, leafy(light, dark), [1.1, 0.2, 0.3], [1.2, 0.8, 1], 0)];

/** A low round stage with a pattern painted on top. */
function dais(radius: number, side: string, pattern: (angle: number, reach: number) => string): Part[] {
  const top = new THREE.RingGeometry(0.01, radius, 48, 9);
  top.rotateX(-Math.PI / 2);
  return [
    tube(radius, radius * 1.05, 0.9, side, [0, 0.2, 0], [0, 0, 0], 32),
    { geometry: top, paint: (c) => pattern(Math.atan2(c.z, c.x), Math.hypot(c.x, c.z) / radius), at: [0, 0.67, 0] },
  ];
}
const petals = (angle: number, count: number) => Math.cos(angle * count) * 0.5 + 0.5;

const diya = (x: number, z: number): Part[] => [smooth(0.36, "#c9603a", [x, 0.85, z], [1, 0.55, 1]), cone(0.17, 0.55, "#ffd84a", [x, 1.3, z], [0, 0, 0], 6)];
/** Festival rangoli with oil lamps around it. */
const rangoli = (): Part[] => [
  ...dais(4.2, "#b85f45", (a, r) => (r > 0.9 ? "#fff3dc" : r > 0.62 ? (petals(a, 12) > (r - 0.62) * 3 ? "#ff5d8f" : "#ffc233") : r > 0.34 ? (petals(a, 8) > (r - 0.34) * 3 ? "#ff8b2e" : "#3fb7a5") : r > 0.14 ? "#fff3dc" : "#e0418a")),
  ...Array.from({ length: 8 }, (_, i) => diya(Math.cos((i * Math.PI) / 4) * 3.95, Math.sin((i * Math.PI) / 4) * 3.95)).flat(),
];
/** Yin and yang in the courtyard of the wall, between two stone lanterns. */
const garden = (): Part[] => [
  ...dais(3.8, "#8d6470", (a, r) => {
    const x = Math.cos(a) * r / 0.8, z = Math.sin(a) * r / 0.8;
    if (r > 0.8) return r > 0.92 ? "#c99a86" : "#e33d35";
    const up = Math.hypot(x, z - 0.5), down = Math.hypot(x, z + 0.5);
    return up < 0.17 ? "#4a3b52" : down < 0.17 ? "#fff4e4" : (x > 0 || up < 0.5) && down > 0.5 ? "#fff4e4" : "#4a3b52";
  }),
  ...[-1, 1].flatMap((i) => [tube(0.35, 0.5, 1.4, "#a99a9f", [i * 5, 0.7, 0]), box(1.1, 0.8, 1.1, "#ffd98a", [i * 5, 1.75, 0]), cone(1.15, 0.7, "#7d6b78", [i * 5, 2.5, 0], [0, Math.PI / 4, 0], 4)]),
];
/** Inlaid marble star, like the floors of the Taj. */
const marble = (): Part[] => dais(4.2, "#d9c3cf", (a, r) => (r > 0.88 ? "#4d7fb8" : r > 0.8 ? "#fff8f0" : r > 0.42 + 0.34 * petals(a, 8) ? "#f3dfe6" : r > 0.3 ? "#d8577f" : r > 0.2 ? "#fff8f0" : "#3f8f86"));
/** A picnic in the park. */
const picnic = (): Part[] => [
  { geometry: new THREE.BoxGeometry(6, 0.12, 4.4, 10, 1, 8), paint: (c) => ((Math.floor((c.x + 30) / 0.6) + Math.floor((c.z + 30) / 0.55)) % 2 ? "#ffffff" : "#ef4d4a"), at: [0, 0.72, 0], turn: [0.06, 0.2, 0] },
  box(1.5, 0.9, 1, "#b9793f", [-1.3, 1.25, -0.4]), { geometry: new THREE.TorusGeometry(0.6, 0.08, 5, 12, Math.PI), paint: "#8f5a2c", at: [-1.3, 1.65, -0.4] },
  smooth(0.72, (c, u) => (Math.floor(u * 14) % 2 ? "#2f8f45" : "#69c35a"), [1.2, 1.35, 0], [1.25, 0.95, 0.95]), smooth(0.24, "#ff5a5a", [0, 1, 0.9]), smooth(0.24, "#ffd23f", [0.5, 1, 1.2]),
];
/** Roman mosaic: a laurel wreath around a sun. */
const mosaic = (): Part[] => dais(4, "#cdb284", (a, r) => (r > 0.9 ? "#8f3d33" : r > 0.8 ? "#f4e5c0" : r > 0.56 ? (petals(a + r * 2.2, 14) > 0.45 ? "#4f8f45" : "#f4e5c0") : r > 0.24 + 0.24 * petals(a, 10) ? "#f4e5c0" : "#f2a93b"));
/** A small fountain on the square. */
const fountain = (): Part[] => [
  tube(3.2, 3.4, 1, "#e7c7a4", [0, 0.5, 0], [0, 0, 0], 24), tube(2.85, 2.85, 0.1, "#6fc3f0", [0, 1, 0], [0, 0, 0], 24), tube(0.35, 0.55, 2.2, "#f2dcc0", [0, 1.7, 0], [0, 0, 0], 10),
  tube(1.5, 0.5, 0.5, "#e7c7a4", [0, 2.7, 0], [0, 0, 0], 18), tube(1.3, 1.3, 0.08, "#8fd6fa", [0, 2.95, 0], [0, 0, 0], 18), smooth(0.35, "#d8f2ff", [0, 3.5, 0], [0.8, 1.9, 0.8]),
  ...Array.from({ length: 6 }, (_, i): Part => ({ geometry: new THREE.TorusGeometry(0.75, 0.07, 4, 8, Math.PI), paint: "#d8f2ff", at: [Math.cos((i * Math.PI) / 3) * 1.75, 2, Math.sin((i * Math.PI) / 3) * 1.75], turn: [0, (-i * Math.PI) / 3, 0], size: [0.7, 1.5, 1] })),
];
const centrepiece: Record<ArenaId, () => Part[]> = { palace: rangoli, "great-wall": garden, "taj-mahal": marble, "liberty-harbor": picnic, colosseum: mosaic, "eiffel-tower": fountain };

/** A few blades of grass, some with a flower. */
const tuft = (green: string, flower?: string): Part[] => [
  ...[-0.35, 0, 0.35].map((x, i) => cone(0.16, 0.9 + (i % 2) * 0.35, green, [x, 0.5, 0], [0, 0, -x * 0.9], 3)),
  ...(flower ? [ball(0.2, flower, [0.1, 1.2, 0.1], [1, 0.8, 1], 0)] : []),
];

/** What grows and stands in each arena. Tall pieces stay at the sides so the landmark is never covered. */
const planting: Record<ArenaId, { tall: (() => Part[])[]; low: (() => Part[])[] }> = {
  palace: { tall: [palm, pots, palm], low: [() => bush("#8cc63f", "#4f8f3a", "#ffb02e"), () => bush("#a3cf4a", "#5d9a3b"), pots, () => bush("#8cc63f", "#4f8f3a", "#ff7a3d")] },
  "great-wall": { tall: [blossomTree, lantern, blossomTree], low: [() => bush("#7fb648", "#477f3d"), () => rock("#c99a86", "#8d6470"), () => bush("#93c24d", "#4f8a3f", "#ff9fc3"), lantern] },
  "taj-mahal": { tall: [cypress, cypress, () => bush("#77b84c", "#3f8443", "#ff7bb0")], low: [() => bush("#77b84c", "#3f8443", "#ff7bb0"), () => bush("#8bc552", "#4b8f45", "#ffffff"), () => bush("#77b84c", "#3f8443", "#ffd35c")] },
  "liberty-harbor": { tall: [lamp, cart, lamp], low: [() => bush("#9bd83c", "#4d9a33", "#ff7bb0"), () => rock("#d8c9b4", "#94836f"), () => bush("#9bd83c", "#4d9a33")] },
  colosseum: { tall: [() => column(5), banner, cypress], low: [() => column(1.6), () => bush("#9bd13f", "#539036"), () => rock("#e8d2a4", "#a98a62"), () => column(2.4)] },
  "eiffel-tower": { tall: [lamp, topiary, cafe], low: [() => bush("#7fbf52", "#458c47", "#ff8fae"), topiary, () => bush("#94cb5a", "#4f944a", "#ffd35c"), cafe] },
};

/** Size of one ground cell, and where the round floors lie. */
const cell = [5, 4.125], floors = [[-14, -23], [24, -25]];

/** Height of the ground at a cell corner. It is level under the path and the round floors, so nothing pokes through. */
function bump(x: number, z: number) {
  const level = (gap: number) => Math.max(0, Math.min(1, gap / 5));
  let k = Math.min(1, (z - landmarkDepth) / 16) * level(Math.abs(z + 6.8) - 6.4);
  for (const [fx, fz] of floors) k *= level(Math.hypot(x - fx, z - fz) - 7.5);
  return (Math.sin(x * 0.19 + z * 0.3) + Math.sin(x * 0.07 - z * 0.21)) * 0.28 * k;
}

/** Height of the drawn ground anywhere, for things that stand on it. */
function standAt(x: number, z: number) {
  const i = Math.floor(x / cell[0]), j = Math.floor((z - landmarkDepth) / cell[1]), u = x / cell[0] - i, v = (z - landmarkDepth) / cell[1] - j;
  const at = (a: number, b: number) => bump(a * cell[0], landmarkDepth + b * cell[1]);
  return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
}

const pathMiddle = (x: number) => -6.8 + Math.sin(x * 0.085) * 1.9;

/** A winding path of stone slabs between the landmark and the hill. */
function path([light, dark, border]: ArenaTheme["path"]): Part {
  const positions: number[] = [], uvs: number[] = [], index: number[] = [], rows = [-2.3, -1.9, -0.65, 0.65, 1.9, 2.3], width = 2.4;
  for (let i = -26; i < 27; i++) for (let row = 0; row < 5; row++) {
    const rim = row === 0 || row === 4, from = (i + (row % 2 ? 0 : 0.5)) * width, gap = rim ? 0 : 0.05, n = positions.length / 3;
    for (const [x, z] of [[from + gap, rows[row] + gap], [from + gap, rows[row + 1] - gap], [from + width - gap, rows[row + 1] - gap], [from + width - gap, rows[row] + gap]]) {
      positions.push(x, 0.06, pathMiddle(x) + z);
      uvs.push(rim ? 1 : ((i * 7 + row * 5) & 3) / 8, 0);
    }
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  return { geometry, paint: (_c, u) => (u > 0.9 ? border : u > 0.2 ? dark : light) };
}

function ground(theme: ArenaTheme): Part {
  const geometry = new THREE.PlaneGeometry(cell[0] * 46, cell[1] * 16, 46, 16);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, landmarkDepth + 33);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, bump(p.getX(i), p.getZ(i)));
  geometry.computeVertexNormals();
  const far = new THREE.Color(theme.far), near = new THREE.Color(theme.near), tone = new THREE.Color();
  return {
    geometry,
    paint: (c) => {
      tone.lerpColors(far, near, Math.min(1, Math.max(0, (c.z - landmarkDepth) / 40)));
      // One tone per ground cell: paving slabs, or mown stripes on the lawns.
      const column = Math.floor(c.x / cell[0]), row = Math.floor((c.z - landmarkDepth) / cell[1]);
      const patch = theme.lawn ? (column % 2 ? 0.8 : -0.8) : Math.sin(column * 12.9 + row * 78.2);
      return `#${tone.multiplyScalar(1 + patch * 0.05).getHexString()}`;
    },
  };
}

/** The arena of the last match. Building one takes a phone about a second, and a rematch is often in the same place. */
let latest: { arena: ArenaId; scenery: THREE.BufferGeometry } | null = null;

/** Disposing the result only frees graphics memory, so it can be drawn again in the next match. */
export function buildArenaScenery(arena: ArenaId): THREE.BufferGeometry {
  if (latest?.arena !== arena) latest = { arena, scenery: growScenery(arena) };
  return latest.scenery;
}

function growScenery(arena: ArenaId): THREE.BufferGeometry {
  const rand = random(arena.length * 7919 + arena.charCodeAt(0));
  const theme = arenaThemes[arena];
  const items = [{ shape: mergeParts([ground(theme), path(theme.path)]), place: new THREE.Matrix4() }];
  // Each kind of plant is made once and then only copied.
  const kinds = new Map<unknown, THREE.BufferGeometry>();
  const add = (make: () => Part[], x: number, z: number, scale: number, kind: unknown = make) => {
    let shape = kinds.get(kind);
    if (!shape) kinds.set(kind, (shape = mergeParts(make())));
    const place = new THREE.Matrix4().compose(new THREE.Vector3(x, standAt(x, z) - 0.08, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (rand() - 0.5) * 0.7), new THREE.Vector3(scale, scale, scale));
    items.push({ shape, place });
  };
  const { tall, low } = planting[arena];
  [-46, -35, -24, 40, 50].forEach((x, i) => add(tall[i % tall.length], x + (rand() - 0.5) * 3, -32 + (i % 2) * 7, 1.35 + rand() * 0.25));
  for (let i = 0; i < 13; i++) add(low[i % low.length], -50 + i * 8.2 + (rand() - 0.5) * 4, -36 + (i % 3) * 6.5 + rand() * 2, 0.8 + rand() * 0.45);
  // One special thing in the middle of the view, and grass and flowers so no corner is bare.
  for (const [x, z] of floors) add(centrepiece[arena], x, z, 1);
  const grass = (green: string, flower: string | undefined, x: number, z: number, scale: number) => add(() => tuft(green, flower), x, z, scale, `${green}${flower}`);
  for (let i = 0; i < 46; i++) grass(theme.lawn ? "#6fbf35" : i % 2 ? "#8fbf4a" : "#6fa544", i % 3 ? undefined : theme.drift[i % 2], -56 + ((i * 0.618) % 1) * 116, -38 + ((i * 0.377) % 1) * 24, 0.6 + rand() * 0.45);
  // Low plants along both sides of the path, seen when the camera rises with a throw.
  for (let i = 0; i < 12; i++) {
    const x = -44 + i * 8 + (rand() - 0.5) * 3, behind = i % 2 === 0;
    add(low[(i + (i >> 2)) % low.length], x, pathMiddle(x) + (behind ? -4.4 : 4.2), (behind ? 0.75 : 0.55) + rand() * 0.2);
  }
  for (let i = 0; i < 40; i++) {
    const x = -46 + ((i * 0.618) % 1) * 92, away = 3 + ((i * 0.377) % 1) * 4;
    grass(theme.lawn ? "#7fcf3c" : i % 2 ? "#8fbf4a" : "#6fa544", i % 2 ? undefined : theme.drift[(i >> 1) % 2], x, pathMiddle(x) + (i % 3 ? -away : away), 0.45 + rand() * 0.35);
  }
  return placeShapes(items);
}

/** Flat five-point star for the "seeing stars" effect. */
export function starShape(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 9 : 21;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return new THREE.ShapeGeometry(shape);
}
