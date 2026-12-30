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

/** Reading a colour from text is slow on phones, and the same few colours come back thousands of times. */
const mixed = new Map<string, THREE.Color>();
function colorOf(name: string) {
  let color = mixed.get(name);
  if (!color) mixed.set(name, (color = new THREE.Color(name)));
  return color;
}

/** Many painted shapes become one vertex-coloured geometry, which draws in a single call. */
export function mergeParts(parts: Part[]): THREE.BufferGeometry {
  const center = new THREE.Vector3();
  let color = colorOf("#ffffff");
  const geometries = parts.map(({ geometry, paint, soft, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], place }) => {
    // Only crisp patterns need separate corners; everything else shares them, which saves most of the work.
    const crisp = typeof paint !== "string" && !soft;
    // Work on a copy: the animals' parts are merged again for every match.
    const g = crisp && geometry.index ? geometry.toNonIndexed() : geometry.clone();
    const p = g.attributes.position, uv = g.attributes.uv, colors = new Float32Array(p.count * 3), group = crisp ? 3 : 1;
    if (typeof paint === "string") color = colorOf(paint);
    for (let i = 0; i < p.count; i += group) {
      if (typeof paint !== "string") {
        let u = 0, v = 0;
        center.set(0, 0, 0);
        for (let k = i; k < i + group; k++) {
          center.x += p.getX(k) / group; center.y += p.getY(k) / group; center.z += p.getZ(k) / group;
          if (uv) { u += uv.getX(k) / group; v += uv.getY(k) / group; }
        }
        color = colorOf(paint(center, u, v));
      }
      for (let k = i; k < i + group; k++) color.toArray(colors, k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.deleteAttribute("uv");
    if (!g.index) g.setIndex(Array.from({ length: p.count }, (_, i) => i));
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn[0], turn[1], turn[2])), new THREE.Vector3(...size)));
    if (place) g.applyMatrix4(place);
    geometry.dispose();
    return g;
  });
  const merged = mergeGeometries(geometries)!;
  geometries.forEach((g) => g.dispose());
  return merged;
}

/** Puts copies of finished shapes in their places and joins them. Every place may turn and grow a shape, but not stretch it. */
export function placeShapes(items: { shape: THREE.BufferGeometry; place: THREE.Matrix4 }[]): THREE.BufferGeometry {
  let corners = 0, order = 0;
  for (const { shape } of items) { corners += shape.attributes.position.count; order += shape.index!.count; }
  const position = new Float32Array(corners * 3), normal = new Float32Array(corners * 3), color = new Float32Array(corners * 3), index = new Uint32Array(order);
  let first = 0, next = 0;
  for (const { shape, place } of items) {
    const m = place.elements, size = Math.hypot(m[0], m[1], m[2]), p = shape.attributes.position.array, n = shape.attributes.normal.array, from = shape.index!.array;
    color.set(shape.attributes.color.array, first * 3);
    for (let i = 0, k = first * 3; i < p.length; i += 3, k += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2], a = n[i] / size, b = n[i + 1] / size, c = n[i + 2] / size;
      position[k] = m[0] * x + m[4] * y + m[8] * z + m[12]; position[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; position[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
      normal[k] = m[0] * a + m[4] * b + m[8] * c; normal[k + 1] = m[1] * a + m[5] * b + m[9] * c; normal[k + 2] = m[2] * a + m[6] * b + m[10] * c;
    }
    for (let i = 0; i < from.length; i++) index[next++] = from[i] + first;
    first += p.length / 3;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(color, 3));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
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
