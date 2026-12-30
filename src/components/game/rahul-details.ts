import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { paintedSkin } from "./cartoon-material";
import { ball } from "./fighter-parts";
import { mergeParts, sweep, type Part } from "./vertex-parts";

/** Sews painted shapes, given in the coordinates of the standing model, onto its bones as one piece. */
function sewOn(root: THREE.Object3D, name: string, pieces: [bone: string, parts: Part[]][]) {
  let dressed: THREE.SkinnedMesh | undefined;
  root.traverse((child) => { if (!dressed && child instanceof THREE.SkinnedMesh) dressed = child; });
  if (!dressed) return;
  const { skeleton, bindMatrix } = dressed;
  const geometries = pieces.map(([bone, parts]) => {
    const joint = skeleton.bones.findIndex(({ name: found }) => found.replaceAll(".", "") === bone);
    const geometry = mergeParts(parts), count = geometry.attributes.position.count;
    geometry.setAttribute("skinIndex", new THREE.BufferAttribute(Uint16Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : Math.max(0, joint))), 4));
    geometry.setAttribute("skinWeight", new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    return geometry;
  });
  const mesh = new THREE.SkinnedMesh(mergeGeometries(geometries)!, paintedSkin);
  geometries.forEach((geometry) => geometry.dispose());
  mesh.name = name;
  root.add(mesh);
  mesh.bind(skeleton, bindMatrix);
}

/** A crisp polo collar with two points and a navy stripe near its edge. */
function poloCollar(): Part {
  const rows = [[0.074, 1.25], [0.079, 1.288], [0.088, 1.292], [0.104, 1.268], [0.126, 1.232], [0.13, 1.226], [0.138, 1.213], [0.146, 1.2]], around = 32, gap = 0.13;
  const positions: number[] = [], uvs: number[] = [], index: number[] = [];
  rows.forEach(([r, y], i) => {
    for (let j = 0; j <= around; j++) {
      const a = gap + (j / around) * (Math.PI * 2 - gap * 2), front = Math.exp(-(((Math.min(a, Math.PI * 2 - a) - gap) / 0.42) ** 2)), out = Math.max(0, i - 2) / 5;
      const reach = r * (1 + front * out * 0.16);
      positions.push(Math.sin(a) * reach, y - front * out * 0.055, Math.cos(a) * reach * (Math.cos(a) > 0 ? 0.94 : 0.8) - 0.03 + front * out * 0.022);
      uvs.push(j / around, i / (rows.length - 1));
      if (i < rows.length - 1 && j < around) {
        const p = i * (around + 1) + j, q = p + around + 1;
        index.push(p, q, p + 1, q, q + 1, p + 1);
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return { geometry, paint: (_, u, v) => (v > 4 / 7 && v < 5 / 7 ? "#2f4f8f" : "#fffdf8") };
}

/** Comfortable walking shoes: white soles, blue uppers, laces. */
const sneaker = (side: number): Part[] => {
  const x = side * 0.116, upper = new THREE.SphereGeometry(1, 20, 12), p = upper.attributes.position;
  // Flat below, so the sole stays on the ground.
  for (let i = 0; i < p.count; i++) p.setY(i, Math.max(-0.3, p.getY(i)));
  upper.computeVertexNormals();
  return [
    { geometry: new THREE.CylinderGeometry(0.076, 0.079, 0.03, 22), paint: "#ffffff", at: [x, 0.017, 0.03], size: [1, 1, 2.1] },
    { geometry: upper, soft: true, paint: (at) => (at.z > 0.78 ? "#f4f6fa" : "#3f78c9"), at: [x, 0.044, 0.028], size: [0.073, 0.058, 0.157] },
    ...[0.075, 0.103].map((z, i): Part => ({ geometry: sweep([[x - 0.036, 0.083 - i * 0.012, z], [x, 0.1 - i * 0.012, z + 0.004], [x + 0.036, 0.083 - i * 0.012, z]], () => 0.0062, 6, 6), paint: "#ffffff" })),
  ];
};

/** A chunky wristwatch. */
function watch(root: THREE.Object3D): Part[] {
  const place = root.getObjectByName("handL")?.matrixWorld ?? new THREE.Matrix4();
  return ([
    { geometry: new THREE.CylinderGeometry(0.044, 0.044, 0.026, 18, 1), paint: "#2b2b33", at: [0, -0.02, 0], size: [0.98, 1, 1] },
    { geometry: new THREE.CylinderGeometry(0.03, 0.03, 0.014, 18), paint: "#f0b93a", at: [0.043, -0.02, 0], turn: [0, 0, Math.PI / 2] },
    { geometry: new THREE.CylinderGeometry(0.024, 0.024, 0.018, 18), paint: "#ffffff", at: [0.043, -0.02, 0], turn: [0, 0, Math.PI / 2] },
    ball(0.005, "#20130f", [0.053, -0.02, 0]),
  ] as Part[]).map((part) => ({ ...part, place }));
}

/** Rahul's finishing touches. The model file is not changed. */
export function addRahulDetails(root: THREE.Object3D) {
  root.updateMatrixWorld(true);
  sewOn(root, "Rahul_Details", [["footL", sneaker(1)], ["footR", sneaker(-1)], ["handL", watch(root)]]);
  // Only worn together with the polo shirt.
  sewOn(root, "Polo_Collar", [["chest", [poloCollar()]]]);
}
