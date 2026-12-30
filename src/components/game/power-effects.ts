import * as THREE from "three";
import type { HeroId } from "@/game/podium/catalog";
import type { ThrowId } from "@/game/podium/specials";
import type { BattlePhase } from "@/game/podium/fighter-motion";
import { painted, paintedBatch } from "./cartoon-material";
import { mergeParts, type Part } from "./vertex-parts";

const ball = (r: number, paint: string, at: number[], size = [1, 1, 1], turn = [0, 0, 0]): Part => ({ geometry: new THREE.SphereGeometry(r, 9, 7), paint, at, size, turn });
const cone = (r: number, h: number, paint: string, at: number[], size = [1, 1, 1]): Part => ({ geometry: new THREE.ConeGeometry(r, h, 9), paint, at, size });
const around = (count: number, part: (angle: number) => Part[]) => Array.from({ length: count }, (_, i) => part((i / count) * Math.PI * 2)).flat();

/** The little thing each weapon power is made of, about 35 game pixels wide. */
const parts: Record<HeroId, () => Part[]> = {
  // A drop of hot tea.
  chai: () => [ball(12, "#b4682e", [0, -4, 0]), cone(10.5, 21, "#b4682e", [0, 11, 0]), ball(4, "#ffe2b8", [-4, 0, 9.5], [0.8, 1.3, 0.5])],
  // A gold coin.
  rival: () => [
    { geometry: new THREE.CylinderGeometry(18, 18, 6, 18), paint: "#e9a51f", turn: [Math.PI / 2, 0, 0] },
    { geometry: new THREE.CylinderGeometry(14, 14, 8, 18), paint: "#ffd84a", turn: [Math.PI / 2, 0, 0] },
    { geometry: new THREE.BoxGeometry(5, 15, 9.5), paint: "#e9a51f" },
  ],
  // A pink flower.
  scout: () => [
    ...around(5, (a) => [ball(9, "#ff6fb0", [Math.cos(a) * 12, Math.sin(a) * 12, 0], [1, 1, 0.55])]), ball(8, "#ffd84a", [0, 0, 3], [1, 1, 0.8]),
    ball(8, "#58b84a", [17, -13, -4], [1.4, 0.6, 0.3], [0, 0, -0.7]),
  ],
  // A snowflake.
  santa: () => around(6, (a) => [
    { geometry: new THREE.BoxGeometry(19, 5, 5), paint: "#eafaff", at: [Math.cos(a) * 9.5, Math.sin(a) * 9.5, 0], turn: [0, 0, a] },
    ball(4.4, "#8fdcff", [Math.cos(a) * 19, Math.sin(a) * 19, 0]),
  ]),
  // A flame.
  rahul: () => [
    ball(13, "#ff6a1f", [0, -4, 0]), cone(12, 28, "#ff6a1f", [0, 14, 0]), cone(6, 17, "#ff6a1f", [-9, 7, 0]),
    ball(8, "#ffd23f", [0, -5, 7], [1, 1, 0.8]), cone(7, 16, "#ffd23f", [0, 6, 7], [1, 1, 0.8]),
  ],
  // A wing that spreads to the right.
  modi: () => [
    ball(12, "#ffffff", [15, 11, 0], [1.75, 0.6, 0.35], [0, 0, 0.5]), ball(11, "#fff3cf", [15, 2, 1], [1.55, 0.55, 0.35], [0, 0, 0.12]), ball(9, "#ffe08a", [11, -6, 2], [1.35, 0.5, 0.35], [0, 0, -0.25]),
  ],
};
export const powerShape = (hero: HeroId) => mergeParts(parts[hero]());

/** Uneven block of ice, as tall as a fighter, standing on the origin. */
function iceShape() {
  const box = new THREE.BoxGeometry(206, 336, 150, 3, 4, 2), p = box.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), wave = Math.sin(x * 0.7 + y * 1.3 + z * 0.9), narrow = 1 - Math.max(0, y) / 900;
    p.setXYZ(i, x * narrow + wave * 9, y + 168 + Math.cos(x * 1.1 + z) * 9, z * narrow + wave * 7);
  }
  const geometry = box.toNonIndexed();
  box.dispose();
  geometry.computeVertexNormals();
  return geometry;
}
const snowShape = () => mergeParts([
  ball(40, "#ffffff", [-52, 334, 10], [1.3, 0.5, 1.4]), ball(48, "#f1fbff", [14, 340, 6], [1.3, 0.55, 1.3]), ball(32, "#ffffff", [70, 330, 16], [1.1, 0.5, 1.5]),
  ball(40, "#ffffff", [-92, 8, 44], [1.3, 0.55, 1]), ball(46, "#f1fbff", [6, 4, 66], [1.7, 0.45, 0.8]), ball(38, "#ffffff", [96, 8, 40], [1.3, 0.55, 1]),
  ...[-70, -28, 22, 62].map((x, i) => ({ ...cone(8, 40 + (i % 2) * 22, "#c9f0ff", [x, 304 - (i % 2) * 10, 78]), turn: [Math.PI, 0, 0] })),
]);

type Scene = {
  phase: BattlePhase; turn: number; special: ThrowId | null; winner: number | null;
  bodies: { x: number; y: number }[];
  shot: { x: number; y: number; visible: boolean }; trail: number[][];
  impact: { x: number; y: number; vx: number; age: number; active: boolean };
  burn: number[]; frozen: boolean[]; shield: boolean[];
};
const room = 34;
const scatter = (i: number, step: number) => (i * step) % 1;

/** Everything the weapon powers add to the scene. Each fighter's things are one batch, drawn in a single call. */
export class PowerShow {
  readonly group = new THREE.Group();
  private batches: THREE.InstancedMesh[];
  private ice: THREE.Group | null = null;
  private counts = [0, 0];
  private spot = new THREE.Object3D();
  private iceAge = 0;
  private broken = { age: 99, x: 0, y: 0 };

  constructor(private heroes: readonly [HeroId, HeroId]) {
    this.batches = heroes.map((hero) => {
      const mesh = new THREE.InstancedMesh(powerShape(hero), paintedBatch, room);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    });
    if (heroes.includes("santa")) {
      const block = new THREE.Mesh(iceShape(), new THREE.MeshLambertMaterial({ color: "#8fdcff", emissive: "#2f7fb8", emissiveIntensity: 0.35, transparent: true, opacity: 0.5, depthWrite: false }));
      block.renderOrder = 2;
      this.ice = new THREE.Group();
      this.ice.add(new THREE.Mesh(snowShape(), painted), block);
      this.ice.visible = false;
      this.group.add(this.ice);
    }
  }

  private put(side: number, x: number, y: number, z: number, scale: number, turn = 0, spin = 0) {
    if (this.counts[side] >= room || scale <= 0.01) return;
    const { spot } = this;
    spot.position.set(x, y, z);
    spot.rotation.set(0, spin, turn);
    spot.scale.setScalar(scale);
    spot.updateMatrix();
    this.batches[side].setMatrixAt(this.counts[side]++, spot.matrix);
  }

  /** Things that fly up from a point and fall back. */
  private burst(side: number, x: number, y: number, age: number, count: number, lean: number) {
    const life = 1.15;
    if (age < 0 || age > life) return;
    for (let i = 0; i < count; i++) {
      const across = (scatter(i, 0.618) - 0.5) * 620 + lean, up = 330 + scatter(i, 0.83) * 420;
      this.put(side, x + across * age, y + 20 + up * age - 620 * age * age, 48 + scatter(i, 0.41) * 40, (0.8 + scatter(i, 0.29) * 0.7) * Math.min(1, (life - age) * 4), Math.sin(i) * 0.5 + age * (i % 2 ? 4 : -4), age * 5 + i);
    }
  }

  /** `props` are the thrown objects. Heights in `live` run downward, as everywhere in the game. */
  update(live: Scene, props: readonly ({ position: THREE.Vector3 } | null)[], t: number, dt: number) {
    this.counts = [0, 0];
    for (const side of [0, 1]) {
      const hero = this.heroes[side], other = 1 - side, me = live.bodies[side], foe = live.bodies[other], prop = props[side];
      const power = live.special === "power" && live.turn === side;
      if (power && prop && (live.phase === "aim" || live.phase === "windup") && hero !== "modi") for (let i = 0; i < 6; i++) {
        const a = t * 3.4 + (i / 6) * Math.PI * 2;
        this.put(side, prop.position.x + Math.cos(a) * 78, prop.position.y + Math.sin(a) * 78, prop.position.z + 20, 0.72 + Math.sin(t * 7 + i) * 0.1, hero === "rahul" ? 0 : a);
      }
      // The dhokla spreads its wings in the hand and flaps on the way.
      if (power && prop && hero === "modi" && (live.phase === "aim" || live.phase === "windup" || live.shot.visible)) {
        const flap = Math.sin(t * (live.shot.visible ? 30 : 9)) * 0.55;
        this.put(side, prop.position.x + 20, prop.position.y + 14, prop.position.z + 34, 2.1, flap);
        this.put(side, prop.position.x - 20, prop.position.y + 14, prop.position.z + 34, 2.1, -flap, Math.PI);
      } else if (power && live.shot.visible) for (let i = 0; i < 11 && live.trail.length; i++) {
        const at = live.trail[Math.floor((i / 11) * live.trail.length)], u = i / 11;
        this.put(side, at[0], -at[1] + Math.sin(t * 14 + i * 1.9) * 24, 24, 0.35 + u * 0.95, hero === "rahul" ? 0 : t * 6 + i);
      }
      if (power && live.impact.active && hero !== "modi") {
        // Stolen coins fly home; the rest spreads both ways.
        this.burst(side, live.impact.x, -live.impact.y, live.impact.age, hero === "chai" ? 24 : 17, hero === "rival" ? -Math.sign(live.impact.vx) * 260 : 0);
      }
      if (hero === "scout" && live.shield[side]) for (let i = 0; i < 9; i++) {
        const a = t * 1.5 + (i / 9) * Math.PI * 2;
        this.put(side, me.x + Math.cos(a) * 128, -me.y + 165 + Math.sin(a * 2 + t) * 62, 20 + Math.sin(a) * 105, 1.15, t * 2 + i);
      }
      if (hero === "rahul" && live.burn[other] > 0 && live.winner === null) for (let i = 0; i < 8; i++) {
        const lick = scatter(t * 0.9 + i * 0.37, 1);
        this.put(side, foe.x + (scatter(i, 0.618) - 0.5) * 170, -foe.y + 25 + scatter(i, 0.37) * 130 + lick * 95, i % 3 ? 74 : -60, Math.sin(Math.PI * lick) * 1.25, Math.sin(t * 9 + i) * 0.16);
      }
      if (hero === "santa" && this.ice) {
        const frozen = live.frozen[other];
        if (frozen) {
          this.iceAge += dt;
          this.broken = { age: 0, x: foe.x, y: -foe.y };
          for (let i = 0; i < 6; i++) {
            const a = t * 0.9 + (i / 6) * Math.PI * 2;
            this.put(side, foe.x + Math.cos(a) * 165, -foe.y + 110 + scatter(i, 0.618) * 210, 30 + Math.sin(a) * 120, 0.85, t + i);
          }
          // Pops up a little too large, then settles.
          const grow = Math.min(1, this.iceAge * 5);
          this.ice.position.set(foe.x, -foe.y - 4, 14);
          this.ice.scale.set(1, grow * (1 + 0.18 * Math.exp(-this.iceAge * 6) * Math.sin(this.iceAge * 26)), 1);
        } else {
          this.iceAge = 0;
          this.broken.age += dt;
          this.burst(side, this.broken.x, this.broken.y + 130, this.broken.age, 14, 0);
        }
        this.ice.visible = frozen;
      }
    }
    this.batches.forEach((mesh, side) => {
      mesh.count = this.counts[side];
      mesh.visible = mesh.count > 0;
      if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
    });
  }

  dispose() {
    for (const mesh of this.batches) { mesh.geometry.dispose(); mesh.dispose(); }
    this.ice?.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.geometry.dispose();
      if (child.material !== painted) child.material.dispose();
    });
  }
}
