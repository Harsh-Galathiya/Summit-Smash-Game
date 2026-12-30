import * as THREE from "three";
import type { ArenaId } from "@/game/podium/catalog";
import { animals, animalShapes } from "./animals";
import { paintedBatch } from "./cartoon-material";

const base = new THREE.Matrix4(), neck = new THREE.Matrix4(), joint = new THREE.Matrix4(), turnY = new THREE.Matrix4().makeRotationY(Math.PI);
const euler = new THREE.Euler(), quaternion = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), spot = new THREE.Vector3();

/** `parent` moved to a pivot and turned there. */
function hinge(out: THREE.Matrix4, parent: THREE.Matrix4, at: readonly number[], x: number, y: number, z: number) {
  joint.compose(spot.set(at[0], at[1], at[2]), quaternion.setFromEuler(euler.set(x, y, z)), one);
  return out.multiplyMatrices(parent, joint);
}

/**
 * All animals of one arena. Every copy shares four shapes (body, head, ears or wings, tail),
 * so the whole crowd takes four drawing orders however many are in view.
 */
export class AnimalCrowd {
  readonly group = new THREE.Group();
  private shapes;
  private meshes;
  private count = 0;
  private place = new THREE.Matrix4();

  constructor(private arena: ArenaId, private room: number) {
    this.shapes = animalShapes(arena);
    const batch = (geometry: THREE.BufferGeometry, copies: number) => {
      const mesh = new THREE.InstancedMesh(geometry, paintedBatch, copies);
      mesh.frustumCulled = false;
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    };
    this.meshes = { body: batch(this.shapes.body, room), head: batch(this.shapes.head, room), pair: batch(this.shapes.pair, room * 2), tail: batch(this.shapes.tail, room) };
  }

  begin() { this.count = 0; }

  /** Adds one animal to this picture. `excited` is 0..1; animals in panic move faster. */
  add(position: THREE.Vector3, rotation: THREE.Euler, scale: THREE.Vector3, time: number, excited: number) {
    if (this.count >= this.room) return;
    const i = this.count++, { head, pair, tail, live } = animals[this.arena], { meshes } = this;
    const calm = live(time), shake = excited * Math.sin(time * 21);
    base.compose(position, quaternion.setFromEuler(rotation), scale);
    meshes.body.setMatrixAt(i, base);
    hinge(neck, base, head.at, calm.head[0] - excited * 0.2, calm.head[1] * (1 - excited), calm.head[2] + shake * 0.1);
    meshes.head.setMatrixAt(i, neck);
    const flap = calm.pair + excited * (0.45 + 0.35 * Math.sin(time * 24));
    // Pivots are given in the animal's own space; those on the head move with it.
    const owner = pair.on === "head" ? neck : base, [x, y, z] = pair.at, [hx, hy, hz] = pair.on === "head" ? head.at : [0, 0, 0];
    hinge(this.place, owner, [x - hx, y - hy, z - hz], 0, 0, flap);
    meshes.pair.setMatrixAt(i * 2, this.place);
    joint.makeTranslation(-x - hx, y - hy, z - hz);
    this.place.multiplyMatrices(owner, joint).multiply(turnY);
    joint.makeRotationZ(flap);
    meshes.pair.setMatrixAt(i * 2 + 1, this.place.multiply(joint));
    meshes.tail.setMatrixAt(i, hinge(this.place, base, tail.at, calm.tail[1], 0, calm.tail[0] + shake * 0.15));
  }

  end() {
    for (const [name, mesh] of Object.entries(this.meshes)) {
      mesh.count = name === "pair" ? this.count * 2 : this.count;
      mesh.visible = this.count > 0;
      if (this.count) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    for (const mesh of Object.values(this.meshes)) mesh.dispose();
    for (const shape of Object.values(this.shapes)) shape.dispose();
  }
}

/** A round shadow that is dark in the middle and fades to nothing at the edge. Radius 1. */
export function softShadow() {
  const rings = [[0, 0.5], [0.45, 0.42], [0.75, 0.2], [1, 0]], sides = 20, positions: number[] = [], colors: number[] = [], index: number[] = [];
  for (const [r, dark] of rings) for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    positions.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    colors.push(0.1, 0.04, 0.14, dark);
  }
  for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) {
    const a = k * sides + i, b = k * sides + ((i + 1) % sides);
    index.push(a, a + sides, b, b, a + sides, b + sides);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}
