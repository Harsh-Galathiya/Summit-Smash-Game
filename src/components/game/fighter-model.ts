import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { HeroId } from "@/game/podium/catalog";
import type { Look } from "@/game/podium/profile-data";
import { cartoon, painted, paintedMaterial } from "./cartoon-material";
import { FighterFace } from "./fighter-face";
import { FighterRig3D } from "./fighter-rig-3d";
import { polishHero } from "./hero-polish";
import { addRahulDetails } from "./rahul-details";
import { loadGlbFromModule } from "./load-glb";

import elderCharModel from "../../../assets/models/elder_character.glb";
import modiModel from "../../../assets/models/modi_character.glb";
import rahulModel from "../../../assets/models/rahul_character.glb";
import rivalHeadModel from "../../../assets/models/rival_head.glb";
import santaModel from "../../../assets/models/santa_character.glb";
import scoutModel from "../../../assets/models/scout_character.glb";
import trumpCharModel from "../../../assets/models/trump_character.glb";
import briefcaseModel from "../../../assets/models/props/briefcase.glb";
import chaiCupModel from "../../../assets/models/props/chai_cup.glb";
import dhoklaModel from "../../../assets/models/props/dhokla.glb";
import flowerPotModel from "../../../assets/models/props/flower_pot.glb";
import potatoModel from "../../../assets/models/props/potato.glb";
import presentModel from "../../../assets/models/props/present.glb";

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
/** Three are light copies of the weapons in assets/ref, made by scripts/build-props.py; the others come from drawn-props.ts. */
const propModels: Record<HeroId, number> = { chai: chaiCupModel, rival: briefcaseModel, scout: flowerPotModel, santa: presentModel, rahul: potatoModel, modi: dhoklaModel };
const drawnProps: HeroId[] = ["santa", "rahul", "modi"];
/** Fighters drawn in code (didi-model.ts, santa-model.ts) and stored by scripts/bake-fighters.cjs. */
const bakedModels = { scout: scoutModel, santa: santaModel };
/** Turned a little toward the player, in radians [x, y]: the chai, the side of the case, the open flowers and a corner of the present can be seen. */
const propTurn: Partial<Record<HeroId, [number, number]>> = { chai: [0.36, 0], rival: [0.1, -0.38], scout: [0.3, 0.2], santa: [0.12, 0.45] };

export async function loadProp(hero: HeroId): Promise<Prop> {
  const { scene } = await loadGlbFromModule(propModels[hero]);
  const [tilt, turn] = propTurn[hero] ?? [0, 0];
  let prop: Prop | null = null;
  scene.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    const material = child.material as THREE.Material, drawn = drawnProps.includes(hero);
    if (drawn) material.dispose();
    prop = { geometry: child.geometry.rotateY(turn).rotateX(tilt), material: drawn ? painted : toFastLambert(material, false) };
  });
  if (!prop) throw new Error(`The weapon of ${hero} has no shape`);
  return prop;
}

export async function loadHero(hero: HeroId): Promise<{ scene: THREE.Object3D; animations: THREE.AnimationClip[] }> {
  if (hero === "scout" || hero === "santa") {
    const { scene } = await loadGlbFromModule(bakedModels[hero]);
    const skin = scene.getObjectByName("Skin") as THREE.SkinnedMesh;
    (skin.material as THREE.Material).dispose();
    skin.material = paintedMaterial(THREE.DoubleSide);
    return { scene, animations: [] };
  }
  // Made by scripts/build-rahul.py: already in the style of the game, with both sets of clothes.
  if (hero === "rahul") {
    const rahul = await loadGlbFromModule(rahulModel);
    addRahulDetails(rahul.scene);
    return rahul;
  }
  // Sculpted by scripts/build-modi.py; the editable Blender file is art/modi/modi_character.blend.
  if (hero === "modi") return loadGlbFromModule(modiModel);
  const [model, head] = await Promise.all([loadGlbFromModule(hero === "rival" ? trumpCharModel : elderCharModel), hero === "rival" ? loadGlbFromModule(rivalHeadModel) : null]);
  polishHero(hero, model.scene, head?.scene);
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

function measure(root: THREE.Object3D) {
  const box = new THREE.Box3().setFromObject(root);
  return { height: Math.max(0.5, box.max.y - box.min.y), minY: Number.isFinite(box.min.y) ? box.min.y : 0 };
}

/**
 * The height of each fighter and the lowest point, as measured by scripts/check-motion.cjs.
 * Measuring moves every point with the skeleton, which takes a phone half a second for each fighter.
 */
export const heroSizes: Record<HeroId, { height: number; minY: number }> = {
  chai: { height: 1.7323, minY: 0 }, rival: { height: 1.9209, minY: 0.0005 }, rahul: { height: 1.8045, minY: 0.002 },
  modi: { height: 1.7068, minY: 0.0005 }, scout: { height: 1.8248, minY: -0.002 }, santa: { height: 2.011, minY: -0.0036 },
};

export function buildCharacter(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }, prop: Prop, size?: { height: number; minY: number }): LoadedCharacter {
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

  const { height, minY } = size ?? measure(root);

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

/** three.js works out the place of every bone even in hidden models. This group and all in it rest while it is hidden. */
export function skipWhenHidden(group: THREE.Object3D) {
  group.updateMatrixWorld = function (force) {
    if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
  };
}

export function setVisible(object: THREE.Object3D | null, visible: boolean) {
  if (object) object.visible = visible;
}
