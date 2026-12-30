import * as THREE from "three";
import { FaceShape, Tailor, about, ball, blend, glow, limb, skeleton } from "./fighter-parts";
import { sweep, type Part } from "./vertex-parts";

const skin = "#d79c70", blush = "#e58a72", nose = "#cc8a60", hair = "#231d22", grey = "#8d868c";
const sari = "#fbf8f0", fold = "#e9e6e2", blue = "#1f57c4", blouse = "#4f86dc";
const white = "#ffffff", dark = "#20130f", brown = "#5a3018", lips = "#b3413f", mouth = "#5e1a1c", gold = "#f0b93a";

/** Pleated sari skirt with the wide and thin blue stripes near the hem. */
function skirt(): Part {
  const top = 0.1, hem = -0.6, around = 96;
  const rows = [0.1, 0.04, -0.05, -0.16, -0.27, -0.38, -0.46, -0.478, -0.49, -0.508, -0.52, -0.585, -0.6];
  const points = rows.map((y) => {
    const t = (top - y) / (top - hem);
    return new THREE.Vector2(0.172 + 0.075 * Math.sin(Math.min(1, t * 2.4) * Math.PI / 2) + 0.03 * t, y);
  });
  const geometry = new THREE.LatheGeometry(points, around);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = (top - y) / (top - hem);
    const angle = Math.atan2(x, z);
    // Deep pleats in front, soft folds elsewhere.
    const front = Math.exp(-((angle / 0.55) ** 2));
    const wave = 1 + t * (0.022 * Math.sin(angle * 8) + 0.085 * front * Math.sin(angle * 12));
    p.setXYZ(i, x * wave, y, z * wave * 0.86);
  }
  geometry.computeVertexNormals();
  return {
    geometry,
    paint: ({ x, y, z }) => {
      if ((y > -0.585 && y < -0.52) || (y < -0.49 && y > -0.508) || (y < -0.46 && y > -0.478)) return blue;
      // The hollows of the pleats lie in soft shade.
      const angle = Math.atan2(x, z), front = Math.exp(-((angle / 0.6) ** 2)), depth = Math.min(1, (top - y) / 0.25);
      return blend(sari, "#cfc8d8", depth * Math.max(0, -Math.sin(angle * 12)) * front * 0.8 + depth * Math.max(0, -Math.sin(angle * 8)) * (1 - front) * 0.35);
    },
  };
}

/** The loose end of the sari: across the chest, over the left shoulder and down the back. */
function pallu(): Part {
  const path = new THREE.CatmullRomCurve3([
    [-0.2, -0.17, 0.03], [-0.13, -0.1, 0.14], [0.0, 0.03, 0.185], [0.1, 0.15, 0.13], [0.135, 0.235, 0.01],
    [0.135, 0.16, -0.14], [0.13, -0.02, -0.21], [0.13, -0.24, -0.265], [0.13, -0.42, -0.285],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  // Rows sit exactly on the edges of the stripes, so the blue border is perfectly clean.
  const rows = [...Array.from({ length: 25 }, (_, i) => (i / 25) * 0.88), 0.88, 0.9, 0.93, 0.98, 1], lines = [0, 0.125, 0.1875, 0.25, 0.42, 0.58, 0.75, 0.8125, 0.875, 1];
  const along = rows.length - 1, across = lines.length - 1, positions: number[] = [], uvs: number[] = [], index: number[] = [];
  const point = new THREE.Vector3(), tangent = new THREE.Vector3(), outward = new THREE.Vector3(), side = new THREE.Vector3(), out = new THREE.Vector3();
  for (let i = 0; i <= along; i++) {
    const u = rows[i];
    path.getPointAt(u, point);
    path.getTangentAt(u, tangent);
    outward.set(point.x * 0.5, Math.max(0, point.y - 0.14) * 3, point.z).normalize();
    side.crossVectors(outward, tangent).normalize();
    const width = 0.17 + 0.05 * Math.max(0, u - 0.6);
    for (let j = 0; j <= across; j++) {
      const v = lines[j];
      out.copy(point).addScaledVector(side, (v - 0.5) * width);
      out.addScaledVector(outward, 0.006 * Math.sin(v * 22 + u * 3));
      // Drape around the body instead of cutting through it.
      const bulge = Math.hypot(out.x / 0.212, out.z / 0.176, Math.max(0, out.y - 0.08) / 0.185);
      if (bulge < 1) {
        const lift = 1 / Math.max(0.35, bulge);
        out.x *= lift; out.z *= lift;
        if (out.y > 0.08) out.y = 0.08 + (out.y - 0.08) * lift;
      }
      positions.push(out.x, out.y, out.z);
      uvs.push(u, v);
      if (i < along && j < across) {
        const a = i * (across + 1) + j, b = a + across + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return {
    geometry,
    paint: (_, u, v) => (v < 0.125 || v > 0.875 || (v > 0.1875 && v < 0.25) || (v > 0.75 && v < 0.8125) || (u > 0.93 && u < 0.98) || (u > 0.88 && u < 0.9) ? blue : sari),
  };
}

/** Hair combed back from a centre parting into the bun: every second row is a little higher, like strands. */
function hairCap(): Part {
  const geometry = new THREE.SphereGeometry(1, 44, 16);
  // The strands meet at the bun, behind the head.
  geometry.rotateX(-Math.PI / 2 - 0.12);
  const p = geometry.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const strand = i % 45 === 44 ? 0 : i % 45, parting = Math.exp(-((v.x / 0.09) ** 2)) * Math.max(0, v.y);
    const grow = 1 + (strand % 2 ? 0.014 : -0.012) - parting * 0.05;
    p.setXYZ(i, v.x * 0.224 * grow, v.y * 0.222 * grow + 0.224, v.z * 0.208 * grow - 0.045);
  }
  geometry.computeVertexNormals();
  return { geometry, soft: true, paint: (at) => blend(hair, "#4a3d49", Math.max(0, at.y - 0.3) * 4 * (0.6 + 0.4 * Math.sin(at.x * 90))) };
}

/** A lock of hair that frames the face, with a grey streak in it. */
const lock = (side: number): Part => ({
  geometry: sweep([[side * 0.006, 0.43, 0.06], [side * 0.07, 0.405, 0.125], [side * 0.155, 0.335, 0.115], [side * 0.202, 0.25, 0.055], [side * 0.196, 0.18, -0.01]],
    (t, a) => (0.05 * Math.sin(Math.PI * Math.min(1, 0.22 + t * 0.7)) + 0.008) * (1 + 0.09 * Math.sin(a * 5)), 12, 10),
  soft: true, paint: (_, u, v) => blend(hair, grey, Math.max(0, 1 - Math.abs(u - 0.22) * 9) * Math.max(0, Math.sin(v * Math.PI)) * 0.95),
});

/** Didi Dhamaka: an original cartoon fighter built on the shared bone names.
 * The game loads the finished shapes from a model file; run scripts/bake-fighters.cjs after a change here.
 */
export function buildDidiModel(): { scene: THREE.Object3D; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Group();
  const tailor = new Tailor();
  const dress = tailor.dress.bind(tailor);
  const hips = skeleton("hips", scene, 0, 0.74);
  const spine = skeleton("spine", hips, 0, 0.11);
  const chest = skeleton("chest", spine, 0, 0.17);
  const head = skeleton("head", chest, 0, 0.25);
  // An oversized head keeps her funny and readable at phone size.
  head.scale.setScalar(1.18);

  dress(hips, [skirt(), ball(0.172, sari, [0, 0.09, 0], [1.02, 0.5, 0.88])]);
  dress(spine, [
    ball(0.178, sari, [0, 0.03, 0.008], [1.02, 0.72, 0.9]),
    ball(0.176, blouse, [0, 0.13, 0], [1, 0.7, 0.84]),
  ]);
  dress(chest, [
    ball(0.192, blouse, [0, 0.07, 0], [1, 0.84, 0.8]),
    { geometry: new THREE.CylinderGeometry(0.062, 0.078, 0.14, 14), paint: skin, at: [0, 0.225, 0.004] },
    pallu(),
  ]);

  const face = new FaceShape([
    { at: [0, 0.2, 0], size: [0.209, 0.213, 0.197] }, { at: [0, 0.09, 0.05], size: [0.15, 0.092, 0.118] },
    { at: [-0.082, 0.14, 0.085], size: [0.098, 0.076, 0.082] }, { at: [0.082, 0.14, 0.085], size: [0.098, 0.076, 0.082] },
  ]);
  const eyeY = 0.24, eye = 0.08, mouthAt = [0, 0.122, 0.15], lidsAt = [0, eyeY + 0.056, 0.15], browsAt = [0, 0.32, 0.15];
  dress(head, [
    // One smooth face with rosy cheeks.
    face.part((p) => blend(skin, blush, 0.75 * (glow(p, [-0.13, 0.155, 0.15], 0.05) + glow(p, [0.13, 0.155, 0.15], 0.05)))),
    ball(0.04, nose, [0, 0.172, 0.202], [1, 0.86, 0.86]), ball(0.021, nose, [-0.031, 0.163, 0.195]), ball(0.021, nose, [0.031, 0.163, 0.195]),
    ...[-1, 1].flatMap((i) => [
      ball(0.042, skin, [i * 0.21, 0.18, -0.005], [0.5, 1.2, 0.85]), ball(0.0165, gold, [i * 0.224, 0.134, 0.01]),
      // Wide, lively eyes with a soft upper lid.
      ball(0.05, white, [i * eye, eyeY, 0.156], [1.08, 1.1, 0.62]), ball(0.03, brown, [i * (eye - 0.007), eyeY - 0.002, 0.179], [1, 1.12, 0.45]),
      ball(0.018, dark, [i * (eye - 0.008), eyeY - 0.002, 0.19], [1, 1.12, 0.4]), ball(0.0085, white, [i * (eye - 0.008) + 0.01, eyeY + 0.011, 0.197]),
      { geometry: new THREE.SphereGeometry(0.0535, 16, 5, 0, Math.PI * 2, 0, Math.PI * 0.25), paint: dark, at: [i * eye, eyeY + 0.003, 0.156], size: [1.1, 1.1, 0.7], turn: [0.1, 0, i * -0.16] } as Part,
    ]),
    hairCap(), lock(-1), lock(1),
    // Low bun with a blue band.
    { geometry: sweep([[0, 0.165, -0.2], [0, 0.17, -0.27], [0, 0.165, -0.345]], (t, a) => 0.1 * Math.sqrt(Math.max(0.02, 1 - (t * 2 - 1) ** 2)) * (1 + 0.05 * Math.sin(a * 6 + t * 5)), 9, 14), paint: hair },
    { geometry: new THREE.TorusGeometry(0.07, 0.015, 6, 18), paint: blue, at: [0, 0.172, -0.232], turn: [0.08, 0, 0] },
  ]);
  dress(skeleton("brows", head, browsAt[0], browsAt[1], browsAt[2]), about(browsAt, [-1, 1].map((i): Part => ({
    geometry: sweep([[i * 0.036, 0.326, 0.184], [i * 0.08, 0.341, 0.174], [i * 0.13, 0.32, 0.142]], (t) => 0.004 + 0.007 * Math.sin(Math.PI * (0.2 + t * 0.75)), 6, 6), paint: hair,
  }))));
  // The lids are folded away until she blinks.
  dress(skeleton("lids", head, lidsAt[0], lidsAt[1], lidsAt[2]), about(lidsAt, [-1, 1].map((i) => ball(0.056, nose, [i * eye, eyeY, 0.156], [1.1, 1.1, 0.96]))));
  dress(skeleton("mouth", head, mouthAt[0], mouthAt[1], mouthAt[2]), about(mouthAt, [
    face.grin(0.092, 0.122, 0.03, 0.066, 0.004, lips), face.grin(0.082, 0.116, 0.027, 0.052, 0.007, mouth), face.grin(0.077, 0.115, 0.026, 0.021, 0.01, white),
    ball(0.026, "#d9666a", [0, 0.076, face.depth(0, 0.076) - 0.004], [1.2, 0.42, 0.5]),
  ]));

  for (const [side, sign] of [["L", 1], ["R", -1]] as const) {
    const upper = skeleton(`upper_arm${side}`, chest, sign * 0.186, 0.15);
    upper.rotation.z = sign * 0.3;
    const fore = skeleton(`forearm${side}`, upper, 0, -0.28);
    fore.rotation.x = -0.25;
    const hand = skeleton(`hand${side}`, fore, 0, -0.265);
    dress(upper, [
      ball(0.078, blouse, [0, 0, 0]), limb(0.078, 0.084, 0.13, blouse), limb(0.086, 0.087, 0.02, blue, -0.13),
      limb(0.06, 0.051, 0.19, skin, -0.185),
    ]);
    dress(fore, [
      limb(0.051, 0.038, 0.275, skin),
      // Wristwatch on one arm, bangles on the other.
      ...(sign > 0
        ? [limb(0.043, 0.043, 0.024, "#2b2b30", -0.222), ball(0.022, white, [sign * 0.042, -0.222, 0], [0.4, 1, 1])]
        : [limb(0.045, 0.045, 0.012, white, -0.21), limb(0.045, 0.045, 0.012, "#c9383c", -0.23)]),
    ]);
    // The rig measures the palm along +y, so the hand bone points down the arm.
    hand.rotation.x = Math.PI;
    dress(hand, [
      ball(0.053, skin, [0, 0.052, 0], [0.8, 1.05, 1.05]),
      // Four round fingers, gently curled, and a thumb.
      ...[-1.5, -0.5, 0.5, 1.5].flatMap((i): Part[] => {
        const long = 0.078 - Math.abs(i - 0.2) * 0.009, z = i * 0.025;
        return [
          { geometry: sweep([[0, 0.075, z * 0.9], [-sign * 0.004, 0.075 + long * 0.55, z * 1.05], [-sign * 0.022, 0.075 + long, z * 1.1]], (t) => 0.0148 - t * 0.0022, 5, 8), paint: skin },
          ball(0.0128, skin, [-sign * 0.022, 0.075 + long, z * 1.1]),
        ];
      }),
      { geometry: sweep([[0, 0.03, -0.035], [-sign * 0.012, 0.06, -0.064], [-sign * 0.022, 0.093, -0.073]], (t) => 0.0185 - t * 0.004, 5, 8), paint: skin }, ball(0.0147, skin, [-sign * 0.022, 0.093, -0.073]),
    ]);

    const thigh = skeleton(`thigh${side}`, hips, sign * 0.092, -0.03);
    const shin = skeleton(`shin${side}`, thigh, 0, -0.315, 0.008);
    const foot = skeleton(`foot${side}`, shin, 0, -0.315, -0.008);
    dress(thigh, [limb(0.074, 0.06, 0.315, fold)]);
    dress(shin, [limb(0.06, 0.047, 0.32, skin)]);
    dress(foot, [
      ball(0.064, skin, [0, -0.026, 0.05], [0.98, 0.66, 1.72]),
      ...[-2, -1, 0, 1, 2].map((i) => ball(0.0165, skin, [i * 0.021, -0.043, 0.155 - Math.abs(i) * 0.009])),
      { geometry: new THREE.CylinderGeometry(0.068, 0.068, 0.026, 18), paint: blue, at: [0, -0.069, 0.052], size: [1.06, 1, 2.05] },
      ...[-1, 1].map((i) => ball(0.014, blue, [i * 0.03, -0.002, 0.08], [1, 0.7, 4], [0.28, i * -0.42, 0])),
    ]);
  }
  // The skirt follows the knees, so a running leg lifts the cloth instead of poking through it.
  tailor.sew(scene, (bone, { x, y }) => {
    if (bone !== "hips" || y > 0) return [];
    const share = Math.min(1, -y / 0.4) * 0.62, left = THREE.MathUtils.smoothstep(x, -0.1, 0.1);
    return [["thighL", share * left], ["thighR", share * (1 - left)]];
  });
  // Eyes open.
  scene.getObjectByName("lids")!.scale.setScalar(0.0001);
  return { scene, animations: [] };
}
