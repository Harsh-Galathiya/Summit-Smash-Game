import * as THREE from "three";
import { painted } from "./cartoon-material";
import { FaceShape, about, ball, blend, glow } from "./fighter-parts";
import { mergeParts, sweep, type Part } from "./vertex-parts";

const skin = "#f0b48c", blush = "#ec8468", nose = "#e79f77", shade = "#dd9a74";
const hair = "#f8cd55", hairLight = "#ffe894", hairDark = "#e0a63a", brow = "#dda133";
const white = "#ffffff", dark = "#1c1512", iris = "#3c8fd8", lips = "#c9675a", mouth = "#6b1f22";

/** Golden strands: light on the ridges, darker in the grooves. */
const strands = (count: number) => (_: THREE.Vector3, u: number, v: number) =>
  blend(blend(hairDark, hair, 0.55 + 0.45 * Math.cos(u * Math.PI * 2 * count)), hairLight, 0.75 * Math.max(0, Math.cos(u * Math.PI * 2 * count)) * Math.sin(Math.PI * Math.min(1, v + 0.1)));

/** One thick, combed lock. */
function lock(points: number[][], width: number, steps = 14): Part {
  return {
    geometry: sweep(points, (t, a) => width * (0.16 + 0.84 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.8)), 0.7)) * (1 + 0.07 * Math.cos(a * 5)) * Math.sqrt(Math.max(0.0004, Math.min(1, t * 9, (1 - t) * 9))), steps, 15),
    paint: strands(5), soft: true,
  };
}

/** Hair around the back and sides of the head, combed backward. */
function backHair(): Part {
  const geometry = new THREE.SphereGeometry(1, 40, 16);
  geometry.rotateX(-Math.PI / 2 - 0.35);
  const p = geometry.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const ridge = 1 + ((i % 41) % 2 && i % 41 !== 40 ? 0.016 : -0.012);
    p.setXYZ(i, v.x * 0.205 * ridge, v.y * 0.225 * ridge + 0.215, v.z * 0.2 * ridge - 0.052);
  }
  geometry.computeVertexNormals();
  return { geometry, soft: true, paint: (at) => blend(hairDark, hair, 0.35 + Math.max(0, at.y - 0.1) * 2.6) };
}

/**
 * Chai Rival's head as a cartoon, in the style of the fighters built in code: big blue eyes,
 * chunky brows, a proud grin and a golden wave of hair. It hangs on the head bone of the supplied model.
 * The game loads the finished shapes from rival_head.glb; run scripts/bake-fighters.cjs after a change here.
 */
export function buildRivalHead(head: THREE.Object3D) {
  const face = new FaceShape([
    { at: [0, 0.205, 0], size: [0.186, 0.2, 0.186] }, { at: [0, 0.085, 0.036], size: [0.156, 0.1, 0.13] },
    { at: [-0.085, 0.118, 0.07], size: [0.092, 0.084, 0.09] }, { at: [0.085, 0.118, 0.07], size: [0.092, 0.084, 0.09] },
  ]);
  const eye = 0.075, eyeY = 0.225, eyeZ = 0.143, browsAt = [0, 0.3, 0.15], lidsAt = [0, eyeY + 0.052, eyeZ], mouthAt = [0, 0.1, 0.15];
  const hang = (name: string | null, at: number[], parts: Part[]) => {
    const mesh = new THREE.Mesh(mergeParts(about(at, parts)), painted);
    mesh.name = name ? `Rival_${name}` : "Rival_Head";
    if (!name) { head.add(mesh); return; }
    const bone = new THREE.Bone();
    bone.name = name;
    bone.position.set(at[0], at[1], at[2]);
    bone.add(mesh);
    head.add(bone);
  };
  hang(null, [0, 0, 0], [
    face.part((p) => blend(skin, blush, 0.62 * (glow(p, [-0.13, 0.135, 0.13], 0.052) + glow(p, [0.13, 0.135, 0.13], 0.052)))),
    { geometry: new THREE.CylinderGeometry(0.076, 0.08, 0.17, 16, 1, true), paint: shade, at: [0, -0.01, -0.012] },
    ball(0.037, nose, [0, 0.168, 0.196], [0.95, 0.95, 0.95]), ball(0.02, nose, [-0.029, 0.158, 0.186]), ball(0.02, nose, [0.029, 0.158, 0.186]),
    ...[-1, 1].flatMap((i) => [
      ball(0.045, skin, [i * 0.192, 0.18, -0.012], [0.5, 1.2, 0.85]), ball(0.026, nose, [i * 0.206, 0.18, 0.004], [0.4, 1.2, 0.8]),
      ball(0.049, white, [i * eye, eyeY, eyeZ], [1.1, 1, 0.66]), ball(0.029, iris, [i * (eye - 0.007), eyeY - 0.003, eyeZ + 0.024], [1, 1.1, 0.45]),
      ball(0.0165, dark, [i * (eye - 0.008), eyeY - 0.003, eyeZ + 0.034], [1, 1.1, 0.4]), ball(0.0085, white, [i * (eye - 0.008) + 0.01, eyeY + 0.01, eyeZ + 0.038]),
      // Proud, slightly lowered lids.
      { geometry: new THREE.SphereGeometry(0.053, 16, 6, 0, Math.PI * 2, 0, Math.PI * 0.31), paint: nose, at: [i * eye, eyeY, eyeZ], size: [1.12, 1.04, 0.74], turn: [0.12, 0, i * 0.12] } as Part,
    ]),
    backHair(),
    // The famous wave: a thick front lock swings from the parting across the forehead and flicks up at the end.
    lock([[0.15, 0.318, 0.1], [0.125, 0.37, 0.15], [0.04, 0.398, 0.18], [-0.07, 0.388, 0.172], [-0.155, 0.352, 0.128], [-0.212, 0.352, 0.075], [-0.236, 0.392, 0.05]], 0.066, 20),
    lock([[0.13, 0.35, 0.1], [0.07, 0.43, 0.135], [-0.04, 0.44, 0.135], [-0.14, 0.4, 0.09], [-0.2, 0.35, 0.02], [-0.215, 0.33, -0.05]], 0.058, 16),
    // The rest is combed straight back.
    ...[-0.13, -0.045, 0.045, 0.125].map((x, k) => lock([
      [x * 0.8, 0.37, 0.1], [x, 0.435 - x * x * 2, 0.02], [x * 1.05, 0.405 - x * x * 2, -0.12], [x * 0.95, 0.3, -0.215], [x * 0.6, 0.18 + (k % 2) * 0.02, -0.225],
    ], 0.056, 12)),
    // Combed sides above the ears.
    ...[-1, 1].flatMap((i) => [
      lock([[i * 0.172, 0.32, 0.075], [i * 0.202, 0.275, 0.01], [i * 0.196, 0.23, -0.08], [i * 0.14, 0.19, -0.17]], 0.045, 10),
      lock([[i * 0.18, 0.26, 0.062], [i * 0.19, 0.205, 0.045], [i * 0.182, 0.16, 0.04]], 0.02, 6),
    ]),
  ]);
  hang("brows", browsAt, [-1, 1].map((i): Part => ({
    geometry: sweep([[i * 0.026, 0.284, 0.186], [i * 0.075, 0.306, 0.176], [i * 0.128, 0.288, 0.142]], (t) => 0.006 + 0.012 * Math.sin(Math.PI * (0.2 + t * 0.72)), 8, 8), paint: brow,
  })));
  hang("lids", lidsAt, [-1, 1].map((i) => ball(0.0545, nose, [i * eye, eyeY, eyeZ], [1.12, 1.02, 1.02])));
  hang("mouth", mouthAt, [
    face.grin(0.08, 0.098, 0.024, 0.058, 0.004, lips), face.grin(0.071, 0.093, 0.021, 0.045, 0.007, mouth), face.grin(0.067, 0.092, 0.02, 0.022, 0.01, white),
  ]);
  // Eyes open.
  head.getObjectByName("lids")!.scale.setScalar(0.0001);
}
