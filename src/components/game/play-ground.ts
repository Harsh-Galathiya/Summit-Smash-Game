import * as THREE from "three";
import type { ArenaId } from "@/game/podium/catalog";

/**
 * The hill the fighters stand on, built from the materials seen in each landmark painting.
 * paved: stone slabs on top; lawn: grass that hangs over the edge.
 */
type GroundStyle = {
  top: "paved" | "lawn";
  topColors: string[];
  edge: string;
  wall: string[];
  joint: string;
  /** Wall block size in game pixels, and how uneven the blocks are (0 = neat masonry). */
  block: [number, number];
  rough: number;
  accent: string;
};

const styles: Record<ArenaId, GroundStyle> = {
  // Carved orange sandstone.
  palace: { top: "paved", topColors: ["#f7bf82", "#f2b274", "#fbca90"], edge: "#ffd77a", wall: ["#e8935c", "#df8652", "#ee9f69", "#d97d4d"], joint: "#a9573f", block: [118, 52], rough: 0.05, accent: "#ffc94f" },
  // The same bricks as the wall in the painting.
  "great-wall": { top: "paved", topColors: ["#e6c39c", "#dbb58d", "#eccda9"], edge: "#f3d9b0", wall: ["#c99b7c", "#bd8d70", "#d3a688", "#b28268"], joint: "#7f5550", block: [84, 40], rough: 0.04, accent: "#b98468" },
  // White marble with a pink evening glow.
  "taj-mahal": { top: "paved", topColors: ["#fff3e6", "#f9e6d8", "#fffaf0"], edge: "#ffffff", wall: ["#f6dccd", "#efd0c2", "#fbe6d8", "#eac6ba"], joint: "#c08f92", block: [140, 64], rough: 0.02, accent: "#58a99a" },
  // City park: lawn over brown earth.
  "liberty-harbor": { top: "lawn", topColors: ["#a6de35", "#97d32f", "#b3e64a"], edge: "#6db52c", wall: ["#b9582c", "#ad4e27", "#c56435", "#a14623"], joint: "#7c3420", block: [120, 84], rough: 0.32, accent: "#dcae83" },
  // Lawn over the remains of a Roman wall.
  colosseum: { top: "lawn", topColors: ["#a4d93a", "#95cd33", "#b2e24c"], edge: "#66aa30", wall: ["#e2c28d", "#d6b37d", "#ecd09f", "#c9a470"], joint: "#96703f", block: [128, 66], rough: 0.14, accent: "#b98f58" },
  // Pale limestone quay along the Seine.
  "eiffel-tower": { top: "paved", topColors: ["#f7d2ab", "#f0c69c", "#fbdcb9"], edge: "#ffe9cb", wall: ["#e8b88f", "#dfab82", "#f0c49d", "#d59f78"], joint: "#a26a5e", block: [104, 46], rough: 0.06, accent: "#c98d6e" },
};

const front = 6, back = -94, bottom = 1500;
const noise = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export function buildPlayGround(arena: ArenaId, points: number[][]): THREE.BufferGeometry {
  const style = styles[arena];
  // The same curve the physics and the fighters' feet use.
  const ground = (x: number) => {
    const cx = Math.max(0, Math.min(3600, x)), i = Math.max(1, points.findIndex((p) => cx <= p[0]));
    const [ax, ay] = points[i - 1], [bx, by] = points[i], u = (cx - ax) / (bx - ax);
    return -(ay + (by - ay) * u * u * (3 - 2 * u));
  };
  const positions: number[] = [], colors: number[] = [], tone = new THREE.Color();
  const polygon = (corners: number[][], color: string, light = 1, lightEnd = light) => {
    for (let i = 1; i + 1 < corners.length; i++) for (const k of [0, i, i + 1]) {
      positions.push(...corners[k]);
      // Corners after the second are the lower ones, so the light can fade downwards.
      tone.set(color).multiplyScalar(k > 1 ? lightEnd : light);
      colors.push(tone.r, tone.g, tone.b);
    }
  };
  const depthLight = (d: number) => Math.max(0.5, 1 - d / 1150);

  // Continuous joint colour behind every block, so no gap shows through.
  const step = 30;
  for (let x = 0; x < 3600; x += step) {
    const a = ground(x), b = ground(x + step);
    for (const [from, to] of [[0, 300], [300, 700], [700, bottom]])
      polygon([[x, a - from, front - 5], [x + step, b - from, front - 5], [x + step, b - to, front - 5], [x, a - to, front - 5]], style.joint, depthLight(from), depthLight(to));
  }

  // Wall blocks follow the hill in rows, offset like real masonry.
  const [bw, bh] = style.block, crust = style.top === "paved" ? 34 : 30;
  for (let row = 0; crust + row * bh < 820; row++) {
    const y0 = crust + row * bh + 4, y1 = y0 + bh - 5;
    for (let i = -1, x = (row % 2 ? -bw / 2 : 0); x < 3600; x += bw, i++) {
      const wobble = (k: number) => (noise(i * 7 + row * 13, k) - 0.5) * style.rough;
      const l = Math.max(0, x + 2.5 + wobble(1) * bw), r = Math.min(3600, x + bw - 2.5 + wobble(2) * bw);
      if (r - l < 8) continue;
      const m = (l + r) / 2, h = bh * 0.9;
      // Odd stones only in rough earth; neat masonry stays calm behind the action.
      const special = style.rough > 0.1 && noise(i, row + 50) > 0.93;
      const color = special ? style.accent : style.wall[Math.floor(noise(i, row) * style.wall.length)];
      // Six corners follow the slope and round off rough blocks.
      polygon([
        [l, ground(l) - y0 - Math.max(0, wobble(3)) * h, front], [r, ground(r) - y0 - Math.max(0, wobble(4)) * h, front],
        [r - Math.abs(wobble(5)) * bw * 0.5, ground(r) - y1 + Math.abs(wobble(6)) * h * 0.5, front], [m, ground(m) - y1, front], [l + Math.abs(wobble(7)) * bw * 0.5, ground(l) - y1 + Math.abs(wobble(8)) * h * 0.5, front],
      ], color, depthLight(y0) * 1.02, depthLight(y1) * 0.94);
      // A lit upper edge gives each block some depth.
      if (style.rough < 0.2) polygon([[l + 2, ground(l + 2) - y0, front + 0.5], [r - 2, ground(r - 2) - y0, front + 0.5], [r - 2, ground(r - 2) - y0 - 5, front + 0.5], [l + 2, ground(l + 2) - y0 - 5, front + 0.5]], color, depthLight(y0) * 1.16);
    }
  }

  if (style.top === "paved") {
    const width = 72;
    for (let i = 0, x = 0; x < 3600; x += width, i++) {
      const l = x + 1.5, r = x + width - 1.5, m = (l + r) / 2, color = style.topColors[Math.floor(noise(i, 3) * style.topColors.length)];
      const a = ground(l) + 6, b = ground(m) + 6, c = ground(r) + 6;
      // Walkway: two rows of slabs into the distance.
      for (const [z0, z1, k] of [[front + 6, -42, 0], [-45, back, 1]]) for (const [p, q, py, qy] of [[l, m, a, b], [m, r, b, c]])
        polygon([[p, py, z0], [q, qy, z0], [q, qy, z1], [p, py, z1]], style.topColors[(Math.floor(noise(i, 3 + k) * 3) + k) % 3], k ? 0.9 : 1);
      polygon([[l, a, front + 6], [m, b, front + 6], [r, c, front + 6], [r, c - 28, front + 6], [m, b - 28, front + 6], [l, a - 28, front + 6]], color, 0.98, 0.9);
      polygon([[l, a, front + 6.5], [m, b, front + 6.5], [r, c, front + 6.5], [r, c - 7, front + 6.5], [m, b - 7, front + 6.5], [l, a - 7, front + 6.5]], style.edge);
      // A small inlaid diamond on every other slab, as on palace floors and quays.
      if (i % 2 === 0) polygon([[m - 8, b - 17, front + 6.6], [m, b - 11, front + 6.6], [m + 8, b - 17, front + 6.6], [m, b - 23, front + 6.6]], style.accent);
    }
  } else {
    const width = 24;
    for (let i = 0, x = 0; x < 3600; x += width, i++) {
      const r = x + width, a = ground(x) + 6, c = ground(r) + 6, color = style.topColors[Math.floor(noise(i, 3) * 3)];
      polygon([[x, a, front + 6], [r, c, front + 6], [r, c, back], [x, a, back]], style.topColors[Math.floor(i / 5) % 2], 0.96);
      polygon([[x, a, front + 6], [r, c, front + 6], [r, c - 22, front + 6], [x, a - 22, front + 6]], color, 1, 0.9);
      // Grass hanging over the edge, dark behind and light in front.
      const drop = 34 + noise(i, 9) * 22;
      polygon([[x - 4, a - 18, front + 5], [r + 4, c - 18, front + 5], [x + width * (0.3 + noise(i, 5) * 0.4), a - drop - 12, front + 5]], style.edge);
      polygon([[x, a - 21, front + 6], [r, c - 21, front + 6], [x + width * (0.3 + noise(i, 6) * 0.4), a - drop, front + 6]], color, 0.9);
      // Blades standing up behind the feet.
      if (noise(i, 11) > 0.35) {
        const h = 13 + noise(i, 12) * 15, z = -20 - noise(i, 13) * 70, bx = x + noise(i, 14) * width;
        for (const lean of [-7, 0, 7]) polygon([[bx - 4 + lean * 0.4, ground(bx) + 4, z], [bx + 4 + lean * 0.4, ground(bx) + 4, z], [bx + lean * 1.6, ground(bx) + 4 + h, z]], lean ? style.edge : style.topColors[2]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}
