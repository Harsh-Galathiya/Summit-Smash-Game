import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { paintedMaterial } from "./cartoon-material";
import { mergeParts, type Paint, type Part } from "./vertex-parts";

/** Adds one bone. Every fighter built in code uses the same bone names, so all animations fit. */
export function skeleton(name: string, parent: THREE.Object3D, x: number, y: number, z = 0) {
  const bone = new THREE.Bone();
  bone.name = name;
  bone.position.set(x, y, z);
  parent.add(bone);
  return bone;
}

/** Large shapes get smooth outlines; a pupil a few pixels wide does not need hundreds of triangles. */
function roundness(r: number): [number, number] {
  return r >= 0.15 ? [22, 15] : r >= 0.09 ? [18, 12] : r >= 0.05 ? [13, 9] : r >= 0.028 ? [10, 7] : [7, 5];
}
export const ball = (r: number, paint: Paint, at: number[], size = [1, 1, 1], turn = [0, 0, 0]): Part =>
  ({ geometry: new THREE.SphereGeometry(r, ...roundness(r * Math.max(...size))), paint, at, size, turn });
/** A tapered limb hanging down from the bone. The rows in the middle let it bend. */
export const limb = (top: number, bottom: number, length: number, paint: Paint, y = -length / 2): Part =>
  ({ geometry: new THREE.CylinderGeometry(top, bottom, length, 12, length > 0.15 ? 5 : 1, length > 0.15), paint, at: [0, y, 0] });
/** Shapes drawn in head coordinates that hang on a bone somewhere else in the head. */
export const about = ([x, y, z]: number[], parts: Part[]): Part[] =>
  parts.map((part) => ({ ...part, place: new THREE.Matrix4().makeTranslation(-x, -y, -z) }));

type Dressed = { bone: THREE.Bone; geometry: THREE.BufferGeometry };
/** Collects the shapes of each bone, then sews them into one skin that is drawn in a single call. */
export class Tailor {
  private pieces: Dressed[] = [];
  dress(bone: THREE.Bone, parts: Part[]) { this.pieces.push({ bone, geometry: mergeParts(parts) }); }

  /** `drape` may hand part of a vertex over to other bones: [bone name, share][]. */
  sew(scene: THREE.Object3D, drape?: (bone: string, at: THREE.Vector3) => [string, number][]) {
    scene.updateMatrixWorld(true);
    const bones: THREE.Bone[] = [];
    scene.traverse((child) => { if (child instanceof THREE.Bone) bones.push(child); });
    const number = new Map(bones.map((bone, i) => [bone.name, i]));
    const local = new THREE.Vector3(), local2 = new THREE.Vector3();
    const geometries = this.pieces.map(({ bone, geometry }) => {
      const p = geometry.attributes.position, joints = new Uint16Array(p.count * 4), weights = new Float32Array(p.count * 4);
      // Elbows and knees bend like rubber: near the joint, both bones share the skin.
      const side = bone.name.slice(-1), limbs = /^(upper_arm|forearm)/.test(bone.name) ? ["upper_arm", "forearm"] : /^(thigh|shin)/.test(bone.name) ? ["thigh", "shin"] : null;
      const lower = limbs && scene.getObjectByName(limbs[1] + side)!;
      const toLower = lower && new THREE.Matrix4().copy(lower.matrixWorld).invert().multiply(bone.matrixWorld);
      for (let i = 0; i < p.count; i++) {
        local.fromBufferAttribute(p, i);
        let shares: [string, number][] = [[bone.name, 1]];
        if (toLower && limbs) {
          const below = THREE.MathUtils.smoothstep(-local2.copy(local).applyMatrix4(toLower).y, -0.05, 0.05);
          shares = [[limbs[0] + side, 1 - below], [limbs[1] + side, below]];
        } else if (drape) {
          const extra = drape(bone.name, local);
          shares = [[bone.name, 1 - extra.reduce((sum, [, share]) => sum + share, 0)], ...extra];
        }
        shares.forEach(([name, share], k) => { joints[i * 4 + k] = number.get(name)!; weights[i * 4 + k] = share; });
      }
      geometry.setAttribute("skinIndex", new THREE.BufferAttribute(joints, 4));
      geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4));
      return geometry.applyMatrix4(bone.matrixWorld);
    });
    const mesh = new THREE.SkinnedMesh(mergeGeometries(geometries)!, paintedMaterial(THREE.DoubleSide));
    geometries.forEach((geometry) => geometry.dispose());
    mesh.name = "Skin";
    scene.add(mesh);
    mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  }
}

/** Half an egg: centre and radii. */
type Egg = { at: number[]; size: number[] };

/** A head without seams: skull, jaw and cheeks melt into one surface. */
export class FaceShape {
  private middle = new THREE.Vector3(0, 0.16, 0.02);
  private way = new THREE.Vector3();
  constructor(private eggs: Egg[]) {}

  /** Distance from the middle of the head to its surface. */
  private reach(way: THREE.Vector3) {
    const { x, y, z } = this.middle;
    let sum = 0;
    for (const { at, size } of this.eggs) {
      const ox = (x - at[0]) / size[0], oy = (y - at[1]) / size[1], oz = (z - at[2]) / size[2];
      const dx = way.x / size[0], dy = way.y / size[1], dz = way.z / size[2];
      const a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - 1, d = b * b - a * c;
      if (d <= 0) continue;
      const far = (-b + Math.sqrt(d)) / a;
      // A soft maximum rounds off the creases between the shapes.
      if (far > 0) sum += Math.exp(far * 90);
    }
    return Math.log(sum) / 90;
  }

  /** How far forward the face is at this height and side, so flat features can be wrapped onto it. */
  depth(x: number, y: number) {
    let low = 0.02, high = 0.4;
    for (let i = 0; i < 16; i++) {
      const z = (low + high) / 2;
      this.way.set(x, y, z).sub(this.middle);
      const length = this.way.length();
      if (length < this.reach(this.way.divideScalar(length))) low = z; else high = z;
    }
    return low;
  }

  part(paint: Paint): Part {
    const geometry = new THREE.SphereGeometry(1, 30, 22), p = geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(this.reach(v)).add(this.middle);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geometry.computeVertexNormals();
    return { geometry, paint, soft: true };
  }

  /** A grin whose corners turn up: `rise` lifts the corners, `open` is how far the jaw drops. */
  grin(width: number, y: number, rise: number, open: number, lift: number, paint: Paint): Part {
    const across = 16, down = 4, positions: number[] = [], index: number[] = [];
    for (let i = 0; i <= across; i++) {
      const x = (i / across) * 2 - 1, corner = x * x;
      const top = y + rise * corner, bottom = top - open * Math.pow(1 - corner, 0.6);
      for (let j = 0; j <= down; j++) {
        const py = top + (bottom - top) * (j / down);
        positions.push(x * width, py, this.depth(x * width, py) + lift);
        if (i < across && j < down) {
          const a = i * (down + 1) + j, b = a + down + 1;
          index.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return { geometry, paint };
  }
}

/** Mixes two colours, for soft painting. */
const from = new THREE.Color(), to = new THREE.Color();
export const blend = (a: string, b: string, share: number) => `#${from.set(a).lerp(to.set(b), Math.max(0, Math.min(1, share))).getHexString()}`;
/** 1 at the given point, fading to 0 around it. */
export const glow = (p: THREE.Vector3, [x, y, z]: number[], size: number) =>
  Math.exp(-((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2) / (size * size));
