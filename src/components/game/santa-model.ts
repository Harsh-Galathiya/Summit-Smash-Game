import * as THREE from "three";
import { FaceShape, Tailor, about, ball, blend, glow, limb, skeleton } from "./fighter-parts";
import { sweep, type Part } from "./vertex-parts";

const skin = "#f3bd98", blush = "#f0776b", nose = "#ee6a5a", red = "#d8262f", darkRed = "#b51d28";
const fur = "#ffffff", shade = "#e9edf6", black = "#26222b", gold = "#ffca3a", mitten = "#2fa85a", dark = "#20130f", blue = "#3f8fd6", mouth = "#6b1a20";

const ring = (radius: number, thick: number, paint: string, at: number[], size = [1, 1, 1], turn = [Math.PI / 2, 0, 0]): Part =>
  ({ geometry: new THREE.TorusGeometry(radius, thick, 7, 24), paint, at, size, turn });

/** Fluffy fur trim: a ring with soft lumps. */
function fluff(radius: number, thick: number, at: number[], size = [1, 1, 1], lumps = 14): Part {
  const geometry = new THREE.TorusGeometry(radius, thick, 7, lumps * 3), p = geometry.attributes.position, n = geometry.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const puff = (i % (lumps * 3 + 1)) % 3 ? thick * 0.09 : -thick * 0.12;
    p.setXYZ(i, p.getX(i) + n.getX(i) * puff, p.getY(i) + n.getY(i) * puff, p.getZ(i) + n.getZ(i) * puff);
  }
  geometry.computeVertexNormals();
  return { geometry, paint: fur, at, size, turn: [Math.PI / 2, 0, 0] };
}

/** A floppy hat in one piece that folds over to one side. */
const hat = (): Part[] => [
  {
    geometry: sweep([[0, 0.33, -0.02], [0.005, 0.4, -0.035], [0.05, 0.47, -0.05], [0.15, 0.505, -0.06], [0.25, 0.47, -0.065], [0.305, 0.4, -0.06], [0.318, 0.32, -0.05]],
      // Soft creases where the cloth bends.
      (t, a) => 0.215 * Math.pow(1 - t, 0.72) * (1 + 0.035 * Math.sin(t * 26) * Math.max(0, Math.cos(a))) + 0.022, 20, 18),
    soft: true, paint: (_, u, v) => blend(red, darkRed, 0.55 * Math.max(0, -Math.sin(v * 26)) * Math.max(0, Math.cos(u * Math.PI * 2))),
  },
  ball(0.064, fur, [0.32, 0.305, -0.048]),
  { ...fluff(0.198, 0.047, [0, 0.352, -0.012], [1.03, 0.98, 1], 13), turn: [Math.PI / 2 - 0.08, 0, 0] },
];

/** One thick beard with waves combed into it, ending in a curl on the chest. */
function beard(): Part[] {
  const geometry = new THREE.SphereGeometry(1, 34, 18), p = geometry.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const down = Math.max(0, -v.y), around = Math.atan2(v.x, v.z);
    // Narrow toward the tip, with deep locks that swirl a little.
    const width = 1 - 0.42 * down * down, wave = 1 + 0.055 * Math.sin(around * 11 + v.y * 4) * (0.35 + down);
    p.setXYZ(i, v.x * 0.196 * width * wave, 0.045 + v.y * (v.y < 0 ? 0.265 : 0.1), 0.075 + v.z * 0.142 * width * wave + down * 0.02);
  }
  geometry.computeVertexNormals();
  return [
    { geometry, soft: true, paint: (at) => blend(fur, "#cfd8ea", 0.5 + 0.5 * Math.sin(Math.atan2(at.x, at.z - 0.075) * 11 + (at.y - 0.045) * 15 + Math.PI)) },
    // The curl at the tip.
    { geometry: sweep([[0, -0.16, 0.13], [0.012, -0.215, 0.15], [-0.012, -0.25, 0.185], [-0.03, -0.232, 0.215]], (t) => 0.056 * Math.pow(1 - t, 0.8) + 0.01, 7, 9), paint: fur },
    // Side whiskers join the beard to the hair.
    ...[-1, 1].map((i): Part => ({ geometry: sweep([[i * 0.196, 0.3, 0.02], [i * 0.212, 0.2, 0.04], [i * 0.187, 0.09, 0.075], [i * 0.12, -0.02, 0.12]], (t, a) => (0.034 + 0.026 * Math.sin(Math.PI * t)) * (1 + 0.07 * Math.sin(a * 4 + t * 8)), 8, 9), paint: fur })),
  ];
}

/** A striped cane tucked behind the belt, in front of the belly. */
const candyCane = (): Part[] => {
  const steps = 16;
  return [{
    geometry: sweep([[-0.185, -0.09, 0.352], [-0.192, 0.02, 0.36], [-0.2, 0.13, 0.35], [-0.215, 0.185, 0.342], [-0.252, 0.196, 0.332], [-0.276, 0.16, 0.326]], () => 0.0175, steps, 8),
    paint: (_, _u, v) => (Math.floor(v * steps) % 2 ? "#e6323c" : "#ffffff"),
  }];
};

/** Santa Dhoom: a round, laughing Santa on the shared bone names.
 * The game loads the finished shapes from a model file; run scripts/bake-fighters.cjs after a change here.
 */
export function buildSantaModel(): { scene: THREE.Object3D; animations: THREE.AnimationClip[] } {
  const scene = new THREE.Group();
  const tailor = new Tailor();
  const dress = tailor.dress.bind(tailor);
  const hips = skeleton("hips", scene, 0, 0.72);
  const spine = skeleton("spine", hips, 0, 0.11);
  const chest = skeleton("chest", spine, 0, 0.17);
  const head = skeleton("head", chest, 0, 0.25);
  head.scale.setScalar(1.15);

  dress(hips, [
    ball(0.235, darkRed, [0, 0.0, 0], [1.04, 0.74, 0.96]),
    fluff(0.246, 0.04, [0, -0.035, 0.025], [1.06, 1.03, 1], 17),
  ]);
  dress(spine, [
    // The famous belly, held up by a very brave belt. The jacket is darker where it folds.
    { ...ball(0.3, (p) => blend(red, darkRed, 0.5 * Math.max(0, -p.y * 4) + 0.35 * Math.max(0, Math.sin(p.x * 34)) * Math.max(0, -p.y * 5)), [0, 0.025, 0.06], [1.02, 0.88, 1.02]), soft: true },
    ring(0.3, 0.03, black, [0, 0, 0.06], [1.04, 1.02, 1.5]),
    { geometry: new THREE.BoxGeometry(0.135, 0.108, 0.03), paint: gold, at: [0, 0, 0.392] },
    { geometry: new THREE.BoxGeometry(0.075, 0.052, 0.034), paint: black, at: [0, 0, 0.394] },
    // A fur strip down the front with two gold buttons.
    { geometry: sweep([[0, 0.05, 0.376], [0, 0.12, 0.352], [0, 0.19, 0.3], [0, 0.245, 0.235]], (t, a) => 0.032 * (1 + 0.12 * Math.sin(t * 30 + a)), 9, 8), paint: fur },
    ball(0.019, gold, [0, 0.115, 0.388]), ball(0.019, gold, [0, 0.185, 0.336]),
    ...candyCane(),
  ]);
  dress(chest, [
    ball(0.21, red, [0, 0.07, 0.01], [1.06, 0.86, 0.94]),
    fluff(0.12, 0.046, [0, 0.185, 0.005], [1.12, 1.02, 1], 11),
  ]);

  const face = new FaceShape([
    { at: [0, 0.2, 0], size: [0.213, 0.209, 0.197] }, { at: [0, 0.095, 0.05], size: [0.15, 0.09, 0.114] },
    { at: [-0.095, 0.16, 0.105], size: [0.085, 0.07, 0.078] }, { at: [0.095, 0.16, 0.105], size: [0.085, 0.07, 0.078] },
  ]);
  const eyeY = 0.245, eye = 0.08, mouthAt = [0, 0.088, 0.2], lidsAt = [0, eyeY + 0.057, 0.15], browsAt = [0, 0.318, 0.17];
  dress(head, [
    // Rosy, bulging cheeks and a big cold nose.
    face.part((p) => blend(skin, blush, 0.95 * (glow(p, [-0.125, 0.165, 0.165], 0.058) + glow(p, [0.125, 0.165, 0.165], 0.058)))),
    ball(0.054, nose, [0, 0.18, 0.214], [1.1, 0.95, 0.95]), ball(0.012, "#ffd9cf", [-0.018, 0.203, 0.255]),
    ...[-1, 1].flatMap((i) => [
      ball(0.042, skin, [i * 0.212, 0.18, 0], [0.5, 1.2, 0.85]),
      // Wide, sparkling eyes.
      ball(0.051, "#ffffff", [i * eye, eyeY, 0.158], [1.06, 1.12, 0.62]), ball(0.03, blue, [i * (eye - 0.006), eyeY, 0.18], [1, 1.1, 0.48]),
      ball(0.018, dark, [i * (eye - 0.007), eyeY, 0.192], [1, 1.1, 0.4]), ball(0.0085, "#ffffff", [i * (eye - 0.007) + 0.01, eyeY + 0.012, 0.199]),
      // Curled moustache in one sweep.
      { geometry: sweep([[i * -0.014, 0.137, 0.236], [i * 0.06, 0.118, 0.236], [i * 0.115, 0.112, 0.205], [i * 0.158, 0.135, 0.17], [i * 0.16, 0.168, 0.158]], (t, a) => (0.038 * Math.pow(1 - t, 0.75) + 0.009) * (1 + 0.06 * Math.sin(a * 5 + t * 9)), 11, 9), paint: "#ffffff" } as Part,
    ]),
    // White hair behind.
    ball(0.21, shade, [0, 0.19, -0.05], [1.02, 1, 0.92]),
    ...beard(),
    ...hat(),
  ]);
  // Thick, jumpy eyebrows.
  dress(skeleton("brows", head, browsAt[0], browsAt[1], browsAt[2]), about(browsAt, [-1, 1].map((i): Part => ({
    geometry: sweep([[i * 0.03, 0.308, 0.2], [i * 0.075, 0.332, 0.192], [i * 0.132, 0.31, 0.152]], (t, a) => (0.008 + 0.014 * Math.sin(Math.PI * (0.2 + t * 0.7))) * (1 + 0.1 * Math.sin(a * 4 + t * 12)), 7, 7), paint: fur,
  }))));
  dress(skeleton("lids", head, lidsAt[0], lidsAt[1], lidsAt[2]), about(lidsAt, [-1, 1].map((i) => ball(0.0565, "#eeb08a", [i * eye, eyeY, 0.158], [1.08, 1.12, 0.96]))));
  // A laughing mouth that opens in the beard.
  dress(skeleton("mouth", head, mouthAt[0], mouthAt[1], mouthAt[2]), about(mouthAt, [
    { geometry: new THREE.SphereGeometry(0.052, 14, 9, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), paint: mouth, at: [0, 0.1, 0.196], size: [1.25, 1.1, 0.55] },
    { geometry: new THREE.CylinderGeometry(0.06, 0.052, 0.016, 14), paint: "#ffffff", at: [0, 0.082, 0.2], size: [0.95, 1, 0.5] },
    ball(0.028, "#e0696d", [0, 0.056, 0.212], [1.15, 0.5, 0.5]),
  ]));

  for (const [side, sign] of [["L", 1], ["R", -1]] as const) {
    const upper = skeleton(`upper_arm${side}`, chest, sign * 0.205, 0.165);
    upper.rotation.z = sign * 0.42;
    const fore = skeleton(`forearm${side}`, upper, 0, -0.325);
    fore.rotation.x = -0.25;
    const hand = skeleton(`hand${side}`, fore, 0, -0.31);
    dress(upper, [ball(0.096, red, [0, 0, 0]), limb(0.096, 0.08, 0.325, red)]);
    dress(fore, [limb(0.08, 0.07, 0.265, red), fluff(0.064, 0.03, [0, -0.26, 0], [1, 1, 1], 8)]);
    // The rig measures the palm along +y, so the hand bone points down the arm.
    hand.rotation.x = Math.PI;
    dress(hand, [
      // Chunky knitted mittens: a round paw, a real thumb and a ribbed cuff with a snowflake on the back.
      ball(0.07, mitten, [-sign * 0.006, 0.078, 0.004], [0.8, 1.28, 1.04]),
      { geometry: sweep([[0, 0.028, -0.036], [-sign * 0.012, 0.062, -0.082], [-sign * 0.02, 0.104, -0.094]], (t) => 0.03 - t * 0.005, 6, 9), paint: mitten }, ball(0.0252, mitten, [-sign * 0.02, 0.104, -0.094]),
      ...[0, 1, 2].map((i): Part => ({ geometry: new THREE.TorusGeometry(0.056 - Math.abs(i - 1) * 0.001, 0.009, 5, 16), paint: i % 2 ? "#ffffff" : "#1f7d43", at: [0, 0.002 + i * 0.014, 0], turn: [Math.PI / 2, 0, 0], size: [0.9, 1, 1] })),
      ...[0, 1, 2].map((i): Part => ({ geometry: new THREE.CapsuleGeometry(0.0042, 0.044, 2, 5), paint: "#ffffff", at: [sign * 0.049, 0.085, 0.004], turn: [(i * Math.PI) / 3, 0, 0] })),
    ]);

    const thigh = skeleton(`thigh${side}`, hips, sign * 0.115, -0.03);
    const shin = skeleton(`shin${side}`, thigh, 0, -0.305, 0.008);
    const foot = skeleton(`foot${side}`, shin, 0, -0.305, -0.008);
    // Sturdy legs in baggy trousers that bulge over the boots.
    dress(thigh, [limb(0.142, 0.122, 0.32, darkRed)]);
    dress(shin, [limb(0.122, 0.118, 0.17, darkRed), fluff(0.102, 0.034, [0, -0.15, 0], [1, 1, 1], 9), limb(0.1, 0.09, 0.18, black, -0.225)]);
    dress(foot, [
      ball(0.092, black, [0, -0.01, 0.05], [1, 0.8, 1.68]),
      { geometry: new THREE.CylinderGeometry(0.094, 0.094, 0.024, 18), paint: "#5a4a44", at: [0, -0.069, 0.05], size: [1, 1, 1.66] },
      { geometry: new THREE.BoxGeometry(0.056, 0.04, 0.02), paint: gold, at: [0, 0.045, 0.14], turn: [-0.5, 0, 0] },
    ]);
  }
  tailor.sew(scene);
  // Eyes open.
  scene.getObjectByName("lids")!.scale.setScalar(0.0001);
  return { scene, animations: [] };
}
