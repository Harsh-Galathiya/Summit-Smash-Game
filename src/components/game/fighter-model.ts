import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { HeroId } from "@/game/podium/catalog";
import type { Look } from "@/game/podium/profile-data";
import { buildDidiModel } from "./didi-model";
import { cartoon, painted, paintedMaterial } from "./cartoon-material";
import { FighterFace } from "./fighter-face";
import { FighterRig3D } from "./fighter-rig-3d";
import { polishHero } from "./hero-polish";
import { addRahulDetails } from "./rahul-details";
import { loadGlbFromModule } from "./load-glb";
import { buildSantaModel } from "./santa-model";
import { mergeParts, sweep, type Part } from "./vertex-parts";

import elderCharModel from "../../../assets/models/elder_character.glb";
import modiModel from "../../../assets/models/modi_character.glb";
import rahulModel from "../../../assets/models/rahul_character.glb";
import trumpCharModel from "../../../assets/models/trump_character.glb";
import briefcaseModel from "../../../assets/models/props/briefcase.glb";
import chaiCupModel from "../../../assets/models/props/chai_cup.glb";
import flowerPotModel from "../../../assets/models/props/flower_pot.glb";

export type LoadedCharacter = {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  rig: FighterRig3D;
  face: FighterFace;
  staticStick: THREE.Object3D | null;
  height: number;
  minY: number;
  activeClip: string;
  prop: Prop;
};

/** The one object a fighter throws. */
export type Prop = { geometry: THREE.BufferGeometry; material: THREE.Material };
/** Game pixels per unit of the thrown objects. */
export const propSize = 96;
/** `hold`: the middle of the object above the palm, `rest`: above the ground when it lies there, both in game pixels. */
export const propPlace: Record<HeroId, { hold: number; rest: number }> = {
  chai: { hold: 19, rest: 25 },
  // The briefcase hangs from its handle.
  rival: { hold: -27, rest: 35 }, scout: { hold: 36, rest: 34 }, santa: { hold: 16, rest: 28 }, rahul: { hold: 16, rest: 28 }, modi: { hold: 16, rest: 28 },
};
/** Light copies of the weapons in assets/ref, made by scripts/build-props.py. */
const propModels = { chai: chaiCupModel, rival: briefcaseModel, scout: flowerPotModel };
/** Turned a little toward the player, in radians [x, y]: the chai, the side of the case and the open flowers can be seen. */
const propTurn = { chai: [0.36, 0], rival: [0.1, -0.38], scout: [0.3, 0.2] };

export async function loadProp(hero: HeroId): Promise<Prop> {
  if (hero === "santa" || hero === "rahul" || hero === "modi") {
    const shape = mergeParts(propParts[hero]());
    // The present shows a corner.
    return { geometry: hero === "santa" ? shape.rotateY(0.45).rotateX(0.12) : shape, material: painted };
  }
  const { scene } = await loadGlbFromModule(propModels[hero]);
  const [tilt, turn] = propTurn[hero];
  let prop: Prop | null = null;
  scene.traverse((child) => { if (child instanceof THREE.Mesh) prop = { geometry: child.geometry.rotateY(turn).rotateX(tilt), material: toFastLambert(child.material as THREE.Material, false) }; });
  if (!prop) throw new Error(`The weapon of ${hero} has no shape`);
  return prop;
}

export async function loadHero(hero: HeroId): Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }> {
  if (hero === "scout") return buildDidiModel();
  if (hero === "santa") return buildSantaModel();
  // Made by scripts/build-rahul.py: already in the style of the game, with both sets of clothes.
  if (hero === "rahul") {
    const rahul = await loadGlbFromModule(rahulModel);
    addRahulDetails(rahul.scene);
    return rahul;
  }
  // Sculpted by scripts/build-modi.py; the editable Blender file is art/modi/modi_character.blend.
  if (hero === "modi") return loadGlbFromModule(modiModel);
  const model = await loadGlbFromModule(hero === "rival" ? trumpCharModel : elderCharModel);
  polishHero(hero, model.scene);
  return model;
}

// Clothing materials only, so skin, hair and faces keep their own colours.
const outfitCloth: Record<Exclude<Look, "classic" | "kurta">, { cloth: string; suit: string; tie: string }> = {
  royal: { cloth: "#b795dc", suit: "#6a4596", tie: "#f0c65c" },
  jade: { cloth: "#7fc9ad", suit: "#2f7a66", tie: "#f1dfac" },
  midnight: { cloth: "#7389b8", suit: "#1f2a47", tie: "#e8bd65" },
};

type Paint = { color: THREE.Color; map: THREE.Texture | null };

/** Recolours the clothes. The original look is remembered, so outfits can be changed back and forth. */
export function dressFighter(root: THREE.Object3D, outfit: Look) {
  // Rahul changes whole pieces of clothing; what is not worn is not drawn.
  for (const [name, worn] of [["Outfit_Polo", outfit !== "kurta"], ["Polo_Collar", outfit !== "kurta"], ["Outfit_Kurta", outfit === "kurta"]] as const) setVisible(root.getObjectByName(name) ?? null, worn);
  const colors = outfit === "classic" || outfit === "kurta" ? null : outfitCloth[outfit];
  root.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    for (const mat of Array.isArray(child.material) ? child.material : [child.material]) {
      if (!(mat instanceof THREE.MeshLambertMaterial) || !["Cloth", "Suit", "Tie"].includes(mat.name)) continue;
      const classic: Paint = (mat.userData.classic ??= { color: mat.color.clone(), map: mat.map });
      // The suit and tie textures are already dark or red; a tint would only turn them black.
      const map = colors && mat.name !== "Cloth" ? null : classic.map;
      if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
      mat.color.set(!colors ? classic.color : mat.name === "Cloth" ? colors.cloth : mat.name === "Suit" ? colors.suit : colors.tie);
    }
  });
}

// Convert heavy PBR MeshStandardMaterial to lightweight MeshLambertMaterial for smooth mobile FPS.
function toFastLambert(mat: THREE.Material, flatShading: boolean, tintHex?: string): THREE.Material {
  if (!(mat instanceof THREE.MeshStandardMaterial)) return mat;
  const map = mat.map;
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace;
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
  }
  const color = tintHex ? new THREE.Color(tintHex) : mat.color.clone();
  const lambert = new THREE.MeshLambertMaterial({
    color,
    map: map ?? null,
    transparent: mat.transparent,
    opacity: mat.opacity,
    side: mat.side,
    vertexColors: mat.vertexColors,
    flatShading,
  });
  lambert.name = mat.name;
  // See-through glass in one go: drawing the back first is not visible on thin lenses.
  lambert.forceSinglePass = true;
  mat.dispose();
  return mat.transparent ? lambert : cartoon(lambert);
}

export function disposeObjectTree(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (obj.geometry && !geometries.has(obj.geometry)) {
        geometries.add(obj.geometry);
        obj.geometry.dispose();
      }
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of list) {
        if (mat && !materials.has(mat)) {
          materials.add(mat);
          if ("map" in mat && mat.map instanceof THREE.Texture && !textures.has(mat.map)) {
            textures.add(mat.map);
            mat.map.dispose();
          }
          (mat.userData.classic as Paint | undefined)?.map?.dispose();
          mat.dispose();
        }
      }
    }
  });
}

/** The same list of vertex data, in the same number format, for every piece. */
function plainPiece(source: THREE.BufferGeometry, color: THREE.Color | null) {
  const count = source.attributes.position.count, plain = new THREE.BufferGeometry();
  for (const [name, size] of [["position", 3], ["normal", 3], ["skinIndex", 4], ["skinWeight", 4], ...(color ? [] : [["uv", 2]])] as [string, number][]) {
    const from = source.attributes[name];
    const data = name === "skinIndex" ? new Uint16Array(count * size) : new Float32Array(count * size);
    if (from) for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) data[i * size + k] = from.getComponent(i, k);
    plain.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  if (color) {
    const data = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) color.toArray(data, i * 3);
    plain.setAttribute("color", new THREE.BufferAttribute(data, 3));
  }
  const moves = source.morphAttributes.position;
  if (moves?.length) {
    plain.morphTargetsRelative = source.morphTargetsRelative;
    plain.morphAttributes.position = moves.map((from) => {
      const data = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) for (let k = 0; k < 3; k++) data[i * 3 + k] = from.getComponent(i, k);
      return new THREE.BufferAttribute(data, 3);
    });
  }
  plain.setIndex(source.index ? Array.from(source.index.array) : Array.from({ length: count }, (_, i) => i));
  return plain;
}

/**
 * The supplied fighters come in about thirty pieces, and each piece costs a phone a separate drawing order.
 * Pieces on one skeleton are joined: plain colours into a single mesh, textured ones by material.
 * Blinking eyes and moving mouths, the walking stick and see-through glass stay separate.
 */
function joinPieces(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
  const moving = new Set(clips.flatMap(({ tracks }) => tracks).filter(({ name }) => name.endsWith(".morphTargetInfluences")).map(({ name }) => name.split(".")[0]));
  const groups = new Map<string, THREE.SkinnedMesh[]>();
  root.traverse((child) => {
    if (!(child instanceof THREE.SkinnedMesh) || Array.isArray(child.material)) return;
    // Lips, teeth and the inside of a mouth open together, so they can be one piece as well.
    const shapes = Object.keys(child.morphTargetDictionary ?? {}).join("+");
    if (!shapes && (moving.has(child.name) || moving.has(child.uuid))) return;
    if (child.name === "Walking_Stick" || child.parent?.name === "Walking_Stick") return;
    const mat = child.material as THREE.MeshLambertMaterial;
    // Pieces painted corner by corner were already joined when the model was made.
    if (!mat.isMeshLambertMaterial || mat.transparent || mat.vertexColors) return;
    const key = `${child.skeleton.uuid}/${mat.map ? mat.uuid : `plain-${mat.side}`}/${shapes}`;
    groups.set(key, [...(groups.get(key) ?? []), child]);
  });
  for (const pieces of groups.values()) {
    if (pieces.length < 2) continue;
    const [first] = pieces, look = first.material as THREE.MeshLambertMaterial, plain = !look.map;
    const parts = pieces.map((piece) => plainPiece(piece.geometry, plain ? (piece.material as THREE.MeshLambertMaterial).color : null));
    const geometry = mergeGeometries(parts);
    if (!geometry) continue;
    const joined = new THREE.SkinnedMesh(geometry, plain ? paintedMaterial(look.side) : look);
    if (first.morphTargetDictionary) {
      joined.morphTargetDictionary = { ...first.morphTargetDictionary };
      joined.name = "Joined_Face";
    } else joined.name = plain ? "Joined_Details" : `Joined_${look.name}`;
    joined.frustumCulled = false;
    root.add(joined);
    joined.bind(first.skeleton, first.bindMatrix);
    for (const piece of pieces) {
      piece.removeFromParent();
      piece.geometry.dispose();
      if (plain) (piece.material as THREE.Material).dispose();
    }
  }
}

export function buildCharacter(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }, prop: Prop): LoadedCharacter {
  const root = gltf.scene;
  const converted = new Map<THREE.Material, THREE.Material>();

  let staticStick: THREE.Object3D | null = null;

  root.traverse((child) => {
    if (child.name === "Walking_Stick") staticStick = child;

    if (child instanceof THREE.Mesh) {
      child.castShadow = false;
      child.receiveShadow = false;
      child.frustumCulled = false;
      const remap = (mat: THREE.Material) => {
        const existing = converted.get(mat);
        if (existing) return existing;
        const fast = toFastLambert(mat, false);
        converted.set(mat, fast);
        return fast;
      };
      child.material = Array.isArray(child.material) ? child.material.map(remap) : remap(child.material);
    }
  });

  joinPieces(root, gltf.animations);
  // Faces follow the voice and the match, so the clips only move the body.
  const clips = gltf.animations.map((clip) => new THREE.AnimationClip(clip.name, clip.duration, clip.tracks.filter(({ name }) => !name.endsWith(".morphTargetInfluences"))));

  const box = new THREE.Box3().setFromObject(root);
  const height = Math.max(0.5, box.max.y - box.min.y);
  const minY = Number.isFinite(box.min.y) ? box.min.y : 0;

  const mixer = new THREE.AnimationMixer(root);
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const clip of clips) {
    actions[clip.name] = mixer.clipAction(clip);
  }

  let activeClip = "";
  if (actions.Idle) {
    actions.Idle.play();
    activeClip = "Idle";
  } else {
    const first = clips[0]?.name;
    if (first && actions[first]) {
      actions[first].play();
      activeClip = first;
    }
  }

  return { root, mixer, actions, rig: new FighterRig3D(root, mixer), face: new FighterFace(root), staticStick, height, minY, activeClip, prop };
}

const tube = (top: number, bottom: number, height: number, paint: string, at: number[], turn?: number[]): Part =>
  ({ geometry: new THREE.CylinderGeometry(top, bottom, height, 8), paint, at, turn });

const rounded = (w: number, h: number, d: number, paint: string, at: number[]): Part => ({ geometry: new RoundedBoxGeometry(w, h, d, 2, 0.035), paint, at });

/** The thrown objects that are built in code. */
const propParts: Record<"santa" | "rahul" | "modi", () => Part[]> = {
  // Rahul's potato: a lumpy one, with eyes and a hopeful little sprout.
  rahul: () => {
    const skin = new THREE.SphereGeometry(0.25, 20, 15), p = skin.attributes.position, n = new THREE.Vector3();
    const lump = (v: THREE.Vector3) => 1 + 0.07 * Math.sin(v.x * 5 + 1) * Math.cos(v.y * 4) + 0.05 * Math.sin(v.z * 6 + v.x * 3);
    const shape = (v: THREE.Vector3) => v.clone().multiplyScalar(0.25 * lump(v)).multiply(new THREE.Vector3(1.3, 0.94, 0.98));
    for (let i = 0; i < p.count; i++) { const at = shape(n.fromBufferAttribute(p, i).normalize()); p.setXYZ(i, at.x, at.y, at.z); }
    skin.computeVertexNormals();
    const eyes = [[0.5, 0.45, 0.75], [-0.6, 0.1, 0.8], [0.1, -0.6, 0.8], [-0.2, 0.75, 0.5], [0.85, -0.2, 0.4], [-0.5, -0.4, -0.75], [0.4, 0.3, -0.85], [-0.85, 0.45, -0.1]];
    return [
      { geometry: skin, soft: true, paint: (at) => (Math.sin(at.x * 31 + at.y * 23) * Math.sin(at.z * 29 - at.x * 17) > 0.35 ? "#c48f4e" : "#d9a663") },
      ...eyes.map(([x, y, z]): Part => {
        const v = new THREE.Vector3(x, y, z).normalize(), at = shape(v);
        return { geometry: new THREE.SphereGeometry(0.03, 8, 6), paint: "#8a5a2c", at: [at.x, at.y, at.z], size: [1, 0.55, 0.6] };
      }),
      tube(0.01, 0.016, 0.09, "#8fcf5a", [0.1, 0.265, 0], [0, 0, -0.25]),
      ...[-1, 1].map((i): Part => ({ geometry: new THREE.SphereGeometry(0.036, 8, 6), paint: "#6fbf4a", at: [0.115 + i * 0.036, 0.315, 0], size: [1.2, 0.45, 0.8], turn: [0, 0, i * 0.5] })),
    ];
  },
  // Modi's dhokla: a fat, spongy yellow cube with mustard seeds, coriander, coconut and a green chilli on top.
  modi: () => {
    const cake = new THREE.BoxGeometry(0.46, 0.34, 0.44, 9, 7, 9), p = cake.attributes.position, round = 0.085, v = new THREE.Vector3(), core = new THREE.Vector3();
    // Round edges, soft steamed sides that bulge, and a top that rises in the middle.
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      core.set(THREE.MathUtils.clamp(v.x, round - 0.23, 0.23 - round), THREE.MathUtils.clamp(v.y, round - 0.17, 0.17 - round), THREE.MathUtils.clamp(v.z, round - 0.22, 0.22 - round));
      v.sub(core).normalize().multiplyScalar(round).add(core);
      const { x, y, z } = v, fat = 1 + 0.09 * (1 - (y / 0.17) ** 2) + 0.012 * Math.sin(x * 23 + y * 31) * Math.sin(z * 27 - y * 19);
      p.setXYZ(i, x * fat, y + (y > 0.1 ? 0.03 * Math.max(0, 1 - (x * x + z * z) * 14) : 0), z * fat);
    }
    cake.computeVertexNormals();
    // Little steam holes on the four sides make it a sponge, not a box.
    const holes = Array.from({ length: 36 }, (_, i): Part => {
      const face = i % 4, k = Math.floor(i / 4), along = (((k * 0.618 + face * 0.29) % 1) - 0.5) * 0.34, up = (((k * 0.755 + face * 0.17) % 1) - 0.5) * 0.23, bulge = 0.09 * (1 - (up / 0.17) ** 2);
      const out = (face % 2 ? 0.22 : 0.23) * (1 + bulge) - 0.002, sign = face < 2 ? 1 : -1, r = 0.012 + ((i * 0.271) % 1) * 0.014;
      return { geometry: new THREE.SphereGeometry(r, 7, 4), paint: i % 3 ? "#d8931f" : "#c47f18", at: face % 2 ? [along, up, sign * out] : [sign * out, up, along], size: face % 2 ? [1.15, 0.8, 0.3] : [0.3, 0.8, 1.15] };
    });
    const speck = (paint: string, x: number, y: number, z: number, r: number, size = [1, 1, 1], turn = [0, 0, 0]): Part => ({ geometry: new THREE.SphereGeometry(r, 7, 5), paint, at: [x, y, z], size, turn });
    return [
      { geometry: cake, soft: true, paint: (at) => (at.y > 0.15 ? "#ffdf5e" : Math.sin(at.x * 61 + at.y * 47) * Math.sin(at.z * 53 - at.y * 39) > 0.45 ? "#e9a92a" : "#fbc93d") },
      ...holes,
      ...[[-0.15, 0.1], [0.02, 0.15], [0.16, 0.12], [-0.08, -0.14], [0.17, -0.1], [-0.17, -0.05], [0.06, -0.16]].map(([x, z]) => speck("#3a2418", x, 0.175, z, 0.014)),
      ...[[-0.12, 0.0, 0.5], [0.13, 0.02, -0.7], [-0.02, 0.09, 1.4], [0.06, -0.09, 0.2]].map(([x, z, a]) => speck("#4fae45", x, 0.177, z, 0.036, [1.2, 0.25, 0.6], [0, a, 0])),
      ...[[-0.06, 0.05], [0.09, 0.08], [0.0, -0.11], [-0.15, -0.12]].map(([x, z]) => speck("#fffdf3", x, 0.176, z, 0.02, [1.4, 0.4, 0.5], [0, x * 20, 0])),
      { geometry: sweep([[-0.13, 0.19, -0.04], [-0.03, 0.225, 0.0], [0.08, 0.225, 0.03], [0.17, 0.205, 0.02]], (t) => 0.034 * Math.sin(Math.PI * (0.16 + t * 0.8)) + 0.004, 10, 8), soft: true, paint: "#38a03c" },
      tube(0.009, 0.013, 0.06, "#8a6a2f", [-0.155, 0.195, -0.045], [0, 0, 1.1]),
    ];
  },
  // Santa's present: green box, gold ribbon and a fat bow.
  santa: () => [
    rounded(0.42, 0.36, 0.42, "#2fa85a", [0, -0.03, 0]), rounded(0.46, 0.11, 0.46, "#3cc26c", [0, 0.16, 0]),
    rounded(0.476, 0.45, 0.1, "#ffd23f", [0, 0, 0]), rounded(0.1, 0.45, 0.476, "#ffd23f", [0, 0, 0]),
    ...[-1, 1].map((i): Part => ({ geometry: new THREE.TorusGeometry(0.075, 0.032, 6, 12), paint: "#ff5d73", at: [i * 0.085, 0.27, 0], turn: [0, 0.3 * i, 0], size: [1.2, 0.85, 1] })),
    { geometry: new THREE.SphereGeometry(0.045, 8, 6), paint: "#ff8c9b", at: [0, 0.25, 0.02] },
  ],
};

export function setVisible(object: THREE.Object3D | null, visible: boolean) {
  if (object) object.visible = visible;
}
