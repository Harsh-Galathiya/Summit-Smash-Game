import * as THREE from "three";
import { painted as paint } from "./cartoon-material";

/**
 * Small improvements to the two supplied models, made while loading.
 */
type Look = { head: number; colors: Record<string, string> };
const looks: Record<"chai" | "rival", Look> = {
  // Brows and moustache now belong to the same face.
  chai: { head: 1.24, colors: { Brows: "#4b413c", Moustache: "#35291f", Skin: "#fff0e2", EyeWhite: "#fffdf6", Iris: "#6b3a1c", Lips: "#c0574a", Frame: "#2b2426" } },
  rival: { head: 1.2, colors: { Skin: "#fff3ea" } },
};

/** Sews a new piece onto one bone, in the coordinates of the standing model. */
function stitch(root: THREE.Object3D, bone: string, geometry: THREE.BufferGeometry, material: THREE.Material, name: string) {
  let dressed: THREE.SkinnedMesh | undefined;
  root.traverse((child) => { if (!dressed && child instanceof THREE.SkinnedMesh) dressed = child; });
  const joint = dressed?.skeleton.bones.findIndex(({ name: found }) => found.replaceAll(".", "") === bone) ?? -1;
  if (!dressed || joint < 0) return;
  const count = geometry.attributes.position.count;
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(Uint16Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : joint)), 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = name;
  mesh.userData.foldsAway = name === "Eyelids";
  root.add(mesh);
  mesh.bind(dressed.skeleton, dressed.bindMatrix);
}

/** The elder came without eyelids: two shells that open and close with a blend shape. */
function eyelids() {
  const geometry = new THREE.BufferGeometry(), open: number[] = [], shut: number[] = [], index: number[] = [];
  const across = 12, down = 7;
  for (const side of [-1, 1]) {
    const start = open.length / 3;
    for (let i = 0; i <= across; i++) for (let j = 0; j <= down; j++) {
      // A bowl in front of the eye; open lids are rolled up to its upper edge.
      const a = Math.PI * (i / across), b = Math.PI * (j / down);
      const x = side * 0.06 - Math.cos(a) * 0.045, edge = Math.sin(a);
      const y = Math.cos(b) * 0.033 * Math.sqrt(edge), z = 0.116 + 0.052 * edge * Math.sqrt(Math.max(0, 1 - (y / 0.04) ** 2)) - Math.abs(Math.cos(a)) * 0.018 + (side * Math.cos(a) < 0 ? -0.006 : 0);
      shut.push(x, 1.485 + y, z + 0.002);
      open.push(x, 1.485 + 0.031 * Math.sqrt(edge) - (j / down) * 0.004, 0.112 + 0.026 * edge);
      if (i < across && j < down) {
        const p = start + i * (down + 1) + j, q = p + down + 1;
        index.push(p, p + 1, q, q, p + 1, q + 1);
      }
    }
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(open, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  geometry.morphAttributes.position = [new THREE.Float32BufferAttribute(shut, 3)];
  geometry.morphAttributes.position[0].name = "Blink";
  return geometry;
}

/** A soft standing collar that closes the dark gap between the neck and the jacket. `open` leaves room for the tie. */
function collar(rings: [number, number][], squeeze: number, lean: number, open = 0) {
  const geometry = new THREE.LatheGeometry(rings.map(([r, y]) => new THREE.Vector2(r, y)), 24, open, Math.PI * 2 - open * 2);
  geometry.scale(1, 1, squeeze);
  geometry.translate(0, 0, lean);
  geometry.computeVertexNormals();
  return geometry;
}

/** Takes the realistic head off the rival's model; `wearHead` gives him a cartoon one. */
function dropHead(root: THREE.Object3D) {
  for (const name of ["Eyebrows", "Eyelids", "Eyes_and_Details", "Hair_Strands", "Hair_Volume", "Mouth"]) {
    const piece = root.getObjectByName(name);
    piece?.traverse((child) => { if (child instanceof THREE.Mesh) { child.geometry.dispose(); (child.material as THREE.Material).dispose(); } });
    piece?.removeFromParent();
  }
  root.getObjectByName("Body")?.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !child.geometry.index) return;
    const p = child.geometry.attributes.position, all = Array.from(child.geometry.index.array as Uint16Array), kept: number[] = [];
    // The hands stay; everything above the collar goes.
    for (let i = 0; i < all.length; i += 3) if (Math.max(p.getY(all[i]), p.getY(all[i + 1]), p.getY(all[i + 2])) < 1.16) kept.push(all[i], all[i + 1], all[i + 2]);
    child.geometry.setIndex(kept);
  });
}

/** Hangs the baked cartoon head (see rival-head.ts) on the head bone. */
function wearHead(bone: THREE.Object3D, head: THREE.Object3D) {
  for (const piece of [...head.children]) {
    const mesh = piece instanceof THREE.Mesh ? piece : piece.children[0] as THREE.Mesh;
    (mesh.material as THREE.Material).dispose();
    mesh.material = paint;
    if (piece === mesh) { bone.add(mesh); continue; }
    // The brows, lids and mouth move like the ones of the other fighters.
    const joint = new THREE.Bone();
    joint.name = piece.name;
    joint.position.copy(piece.position);
    joint.scale.copy(piece.scale);
    joint.add(mesh);
    bone.add(joint);
  }
}

/** `head`: the rival's cartoon head. */
export function polishHero(hero: "chai" | "rival", root: THREE.Object3D, head?: THREE.Object3D) {
  const { head: size, colors } = looks[hero];
  root.updateMatrixWorld(true);
  const painted = new Set<THREE.Material>();
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || painted.has(child.material)) return;
    painted.add(child.material);
    const paint = colors[child.material.name];
    if (paint) child.material.color.set(paint);
  });
  if (hero === "chai") stitch(root, "head", eyelids(), new THREE.MeshStandardMaterial({ name: "Lids", color: "#a9693f", side: THREE.DoubleSide }), "Eyelids");
  else {
    stitch(root, "chest", collar([[0.1, 1.262], [0.113, 1.277], [0.124, 1.26], [0.136, 1.215], [0.146, 1.18]], 0.95, -0.014), new THREE.MeshStandardMaterial({ name: "Shirt", color: "#f7f4ef", side: THREE.DoubleSide }), "Collar_Fill");
    stitch(root, "chest", collar([[0.126, 1.23], [0.134, 1.262], [0.15, 1.264], [0.178, 1.232], [0.215, 1.17]], 0.82, -0.036, 1.05), new THREE.MeshStandardMaterial({ name: "Trim", color: "#1c2947", side: THREE.DoubleSide }), "Collar_Roll");
  }
  const headBone = root.getObjectByName("head");
  if (head && headBone) {
    dropHead(root);
    wearHead(headBone, head);
  }
  // A larger head reads better on a phone, like the fighters built in code.
  headBone?.scale.multiplyScalar(size);
  root.updateMatrixWorld(true);
}
