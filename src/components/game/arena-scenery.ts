import * as THREE from "three";
import type { ArenaId } from "@/game/podium/catalog";
import { mergeParts, type Paint, type Part } from "./vertex-parts";

/** The colours behind the fighters, and what drifts in the wind. */
type ArenaTheme = {
  sky: string;
  far: string;
  near: string;
  sun: string;
  shade: string;
  drift: [string, string];
  lawn?: boolean;
};

export const arenaThemes: Record<ArenaId, ArenaTheme> = {
  palace: { sky: "#8d74f5", far: "#eda068", near: "#c96f4c", sun: "#ffe9c4", shade: "#a5688a", drift: ["#ffb02e", "#ff7a3d"] },
  "great-wall": { sky: "#8a74fb", far: "#e59a62", near: "#b9684c", sun: "#ffe4c6", shade: "#8f6596", drift: ["#ffb3cf", "#ff86b4"] },
  "taj-mahal": { sky: "#8d77fb", far: "#f0b184", near: "#cf8263", sun: "#fff0d6", shade: "#a274a8", drift: ["#ff8fc0", "#ffd3e4"] },
  "liberty-harbor": { sky: "#0f92ff", far: "#a9dc34", near: "#5fae2f", sun: "#fff8e0", shade: "#6f8fb8", drift: ["#ffffff", "#ff5a5a"], lawn: true },
  colosseum: { sky: "#0f8fff", far: "#a5da36", near: "#69ab30", sun: "#fff6da", shade: "#7a8fae", drift: ["#8ed05a", "#d8433b"], lawn: true },
  "eiffel-tower": { sky: "#8b74fb", far: "#eeae7c", near: "#c67c60", sun: "#ffe8cc", shade: "#94699c", drift: ["#ffc24d", "#ff9f6b"] },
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

function palm(): Part[] {
  const parts: Part[] = [];
  for (let i = 0; i < 6; i++) parts.push(tube(0.24 - i * 0.015, 0.3 - i * 0.015, 1.1, i % 2 ? "#a9713f" : "#8f5a33", [Math.sin(i * 0.25) * 0.5, 0.5 + i * 1.02, 0], [0, 0, -0.08 * i * 0.6], 7));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    parts.push({ geometry: new THREE.ConeGeometry(0.42, 3, 4), paint: i % 2 ? "#5fa53a" : "#7cc048", at: [0.48 + Math.cos(a) * 1.35, 6.25 - 0.35, Math.sin(a) * 1.35], turn: [Math.sin(a) * 1.95, 0, -Math.cos(a) * 1.95], size: [1, 1, 0.5] });
  }
  for (const x of [-0.1, 0.25]) parts.push(ball(0.24, "#d8892f", [0.45 + x, 5.9, 0.35], [1, 1, 1], 0));
  return parts;
}

const cypress = (): Part[] => [tube(0.18, 0.22, 0.8, "#7a4a30", [0, 0.4, 0]), smooth(1, (c) => (c.x > 0.1 ? "#4f9a3c" : "#2f7440"), [0, 3.4, 0], [0.85, 3, 0.85])];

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

/** What grows and stands in each arena. Tall pieces stay at the sides so the landmark is never covered. */
const planting: Record<ArenaId, { tall: (() => Part[])[]; low: (() => Part[])[] }> = {
  palace: { tall: [palm, pots, palm], low: [() => bush("#8cc63f", "#4f8f3a", "#ffb02e"), () => bush("#a3cf4a", "#5d9a3b"), pots, () => bush("#8cc63f", "#4f8f3a", "#ff7a3d")] },
  "great-wall": { tall: [blossomTree, lantern, blossomTree], low: [() => bush("#7fb648", "#477f3d"), () => rock("#c99a86", "#8d6470"), () => bush("#93c24d", "#4f8a3f", "#ff9fc3"), lantern] },
  "taj-mahal": { tall: [cypress, cypress, () => bush("#77b84c", "#3f8443", "#ff7bb0")], low: [() => bush("#77b84c", "#3f8443", "#ff7bb0"), () => bush("#8bc552", "#4b8f45", "#ffffff"), () => bush("#77b84c", "#3f8443", "#ffd35c")] },
  "liberty-harbor": { tall: [lamp, cart, lamp], low: [() => bush("#9bd83c", "#4d9a33", "#ff7bb0"), () => rock("#d8c9b4", "#94836f"), () => bush("#9bd83c", "#4d9a33")] },
  colosseum: { tall: [() => column(5), banner, cypress], low: [() => column(1.6), () => bush("#9bd13f", "#539036"), () => rock("#e8d2a4", "#a98a62"), () => column(2.4)] },
  "eiffel-tower": { tall: [lamp, topiary, cafe], low: [() => bush("#7fbf52", "#458c47", "#ff8fae"), topiary, () => bush("#94cb5a", "#4f944a", "#ffd35c"), cafe] },
};

function ground(theme: ArenaTheme): Part {
  const geometry = new THREE.PlaneGeometry(230, 66, 46, 16);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, landmarkDepth + 33);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), depth = Math.min(1, (z - landmarkDepth) / 16);
    p.setY(i, (Math.sin(x * 0.19 + z * 0.3) + Math.sin(x * 0.07 - z * 0.21)) * 0.28 * depth);
  }
  geometry.computeVertexNormals();
  const far = new THREE.Color(theme.far), near = new THREE.Color(theme.near), tone = new THREE.Color();
  return {
    geometry,
    paint: (c) => {
      tone.lerpColors(far, near, Math.min(1, Math.max(0, (c.z - landmarkDepth) / 40)));
      // One tone per ground cell: paving slabs, or mown stripes on the lawns.
      const column = Math.floor(c.x / 5), row = Math.floor((c.z - landmarkDepth) / 4.125);
      const patch = theme.lawn ? (column % 2 ? 0.8 : -0.8) : Math.sin(column * 12.9 + row * 78.2);
      return `#${tone.multiplyScalar(1 + patch * 0.035).getHexString()}`;
    },
  };
}

export function buildArenaScenery(arena: ArenaId): THREE.BufferGeometry {
  const rand = random(arena.length * 7919 + arena.charCodeAt(0));
  const parts: Part[] = [ground(arenaThemes[arena])];
  const add = (make: () => Part[], x: number, z: number, scale: number) => {
    const place = new THREE.Matrix4().compose(new THREE.Vector3(x, -0.1, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (rand() - 0.5) * 0.7), new THREE.Vector3(scale, scale, scale));
    for (const part of make()) parts.push({ ...part, place });
  };
  const { tall, low } = planting[arena];
  [-46, -35, -24, 40, 50].forEach((x, i) => add(tall[i % tall.length], x + (rand() - 0.5) * 3, -32 + (i % 2) * 7, 1.35 + rand() * 0.25));
  for (let i = 0; i < 13; i++) add(low[i % low.length], -50 + i * 8.2 + (rand() - 0.5) * 4, -36 + (i % 3) * 6.5 + rand() * 2, 0.8 + rand() * 0.45);
  return mergeParts(parts);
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
