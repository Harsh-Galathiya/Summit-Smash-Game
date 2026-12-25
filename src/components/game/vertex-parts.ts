import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Colour of a triangle from its centre and texture position, which keeps stripe edges crisp. */
export type Paint = string | ((at: THREE.Vector3, u: number, v: number) => string);
export type Part = {
  geometry: THREE.BufferGeometry;
  paint: Paint;
  /** Blend a painted colour from corner to corner instead of giving each triangle one colour. */
  soft?: boolean;
  at?: number[]; turn?: number[]; size?: number[]; place?: THREE.Matrix4;
};

/** Many painted shapes become one vertex-coloured geometry, which draws in a single call. */
export function mergeParts(parts: Part[]): THREE.BufferGeometry {
  const center = new THREE.Vector3(), color = new THREE.Color();
  const geometries = parts.map(({ geometry, paint, soft, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], place }) => {
    // Only crisp patterns need separate corners; everything else shares them, which saves most of the work.
    const crisp = typeof paint !== "string" && !soft;
    const g = crisp && geometry.index ? geometry.toNonIndexed() : geometry;
    const p = g.attributes.position, uv = g.attributes.uv, colors = new Float32Array(p.count * 3), group = crisp ? 3 : 1;
    if (typeof paint === "string") color.set(paint);
    for (let i = 0; i < p.count; i += group) {
      if (typeof paint !== "string") {
        let u = 0, v = 0;
        center.set(0, 0, 0);
        for (let k = i; k < i + group; k++) {
          center.x += p.getX(k) / group; center.y += p.getY(k) / group; center.z += p.getZ(k) / group;
          if (uv) { u += uv.getX(k) / group; v += uv.getY(k) / group; }
        }
        color.set(paint(center, u, v));
      }
      for (let k = i; k < i + group; k++) color.toArray(colors, k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute("uv");
    if (!g.index) g.setIndex(Array.from({ length: p.count }, (_, i) => i));
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])), new THREE.Vector3(...size)));
    if (place) g.applyMatrix4(place);
    if (g !== geometry) geometry.dispose();
    return g;
  });
  const merged = mergeGeometries(geometries)!;
  geometries.forEach((g) => g.dispose());
  return merged;
}

/** A soft tube along a curve; `radius` and the paint's `v` run from 0 at the start to 1 at the end. */
export function sweep(points: number[][], radius: (t: number, angle: number) => number, steps: number, sides: number): THREE.BufferGeometry {
  const path = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const { normals, binormals } = path.computeFrenetFrames(steps);
  const positions: number[] = [], uvs: number[] = [], index: number[] = [], p = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) for (let j = 0; j < sides; j++) {
    const a = (j / sides) * Math.PI * 2, r = radius(i / steps, a);
    path.getPointAt(i / steps, p).addScaledVector(normals[i], Math.cos(a) * r).addScaledVector(binormals[i], Math.sin(a) * r);
    positions.push(p.x, p.y, p.z);
    uvs.push(j / sides, i / steps);
    if (i < steps) {
      const b = i * sides + j, c = i * sides + ((j + 1) % sides);
      index.push(b, c, b + sides, c, c + sides, b + sides);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}
