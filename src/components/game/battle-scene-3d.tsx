/* eslint-disable react/no-unknown-property */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, memo, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import * as THREE from "three";
import { Image } from "@/components/game/game-image";
import type { HeroId } from "@/game/podium/catalog";
import type { Camera } from "@/game/podium/rules";
import type { BattlePhase } from "@/game/podium/actor-pose";
import { loadGlbFromModule } from "./load-glb";

import arenaBgModel from "../../../assets/models/lowpoly_archery_arena_bg.glb";
import elderCharModel from "../../../assets/models/elder_character.glb";
import trumpCharModel from "../../../assets/models/trump_character.glb";

// Harmonized sunset-royal palette matching the game's purple/gold HUD and Lobby screens.
const SKY_ZENITH = "#6952b3";
const SKY_MID = "#b585dc";
const SKY_HORIZON = "#f9c69e";
const FOG_COLOR = "#ddb4d6";

const ARENA_THEME_COLORS: Record<string, string> = {
  MountainSlate: "#6d5f94",
  SnowWhite: "#fcecd9",
  CloudWhite: "#ffe7df",
  WaterBlue: "#5bb4d6",
  GrassBright: "#72b44b",
  GrassMid: "#579741",
  GrassDeep: "#407938",
  PineDark: "#24614d",
  PineMid: "#337d5e",
  LeafDark: "#4e8d3d",
  LeafMid: "#6cab44",
  LeafLight: "#8ac34e",
  WoodTrunk: "#7d4b31",
  WoodLight: "#be7e4c",
  RoofTerracotta: "#d95b45",
  FlagRed: "#f05044",
  RockDark: "#5b5169",
  RockLight: "#8d819c",
  FlowerPink: "#ff7ba9",
  FlowerYellow: "#ffd866",
};

const BASE_CAM_X = 0;
const BASE_CAM_Y = 9.5;
const BASE_CAM_Z = 28;
const BASE_LOOK_Y = 6.2;
const BASE_LOOK_Z = -20;
const CAM_FOV = 46;
const CAM_FOV_RAD = (CAM_FOV * Math.PI) / 180;
const GAME_PLANE_DEPTH = 14;
const CHARACTER_WORLD_HEIGHT = 315;

const GUIDE_DOT_COUNT = 20;
const TRAIL_DOT_COUNT = 14;

export type Character3DSnapshot = {
  x: number;
  y: number;
  groundY: number;
  angle: number;
  lift: number;
  pullActive: boolean;
  pullValid: boolean;
  pullStrength: number;
  aimAngle: number;
  aimPower: number;
  holdingCup: boolean;
};

export type BattleScene3DState = {
  camera: Camera;
  shake: number;
  phase: BattlePhase;
  turn: number;
  windupProgress: number;
  flightAge: number;
  winner: number | null;
  lastHitSide: number | null;
  lastHitAge: number;
  bodies: [Character3DSnapshot, Character3DSnapshot];
  shot: { x: number; y: number; groundY: number; age: number; visible: boolean };
  guide: number[][];
  trail: number[][];
  impact: { x: number; y: number; groundY: number; age: number; active: boolean };
  groundHeight: (gameX: number) => number;
};

export const createInitialBattleScene3DState = (
  camera: Camera,
  groundHeight: (gameX: number) => number,
): BattleScene3DState => ({
  camera,
  shake: 0,
  phase: "intro",
  turn: 0,
  windupProgress: 0,
  flightAge: 0,
  winner: null,
  lastHitSide: null,
  lastHitAge: 99,
  bodies: [
    { x: 520, y: groundHeight(520), groundY: groundHeight(520), angle: 0, lift: 0, pullActive: false, pullValid: false, pullStrength: 0, aimAngle: 44, aimPower: 72, holdingCup: true },
    { x: 3080, y: groundHeight(3080), groundY: groundHeight(3080), angle: 0, lift: 0, pullActive: false, pullValid: false, pullStrength: 0, aimAngle: 42, aimPower: 76, holdingCup: false },
  ],
  shot: { x: 0, y: 0, groundY: 755, age: 0, visible: false },
  guide: [],
  trail: [],
  impact: { x: 0, y: 0, groundY: 755, age: 0, active: false },
  groundHeight,
});

type ThrowBones = {
  chest: THREE.Object3D | null;
  head: THREE.Object3D | null;
  upperArmR: THREE.Object3D | null;
  forearmR: THREE.Object3D | null;
  handR: THREE.Object3D | null;
  staticStick: THREE.Object3D | null;
};

type LoadedCharacter = {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Record<string, THREE.AnimationAction>;
  bones: ThrowBones;
  height: number;
  minY: number;
  activeClip: string;
};

function heroModelModule(hero: HeroId): number {
  return hero === "rival" ? trumpCharModel : elderCharModel;
}

function isStickHero(hero: HeroId): boolean {
  return hero !== "rival";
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
    flatShading,
  });
  mat.dispose();
  return lambert;
}

function disposeObjectTree(root: THREE.Object3D) {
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
          mat.dispose();
        }
      }
    }
  });
}

function pickActionName(
  actions: Record<string, THREE.AnimationAction>,
  side: 0 | 1,
  state: BattleScene3DState,
): string {
  const has = (name: string) => Boolean(actions[name]);
  if (state.winner === side && (state.phase === "impact" || state.phase === "ended")) {
    if (has("Gesture_Wave")) return "Gesture_Wave";
  }
  return has("Idle") ? "Idle" : Object.keys(actions)[0] ?? "";
}

function buildCharacter(gltf: { scene: THREE.Object3D; animations: THREE.AnimationClip[] }): LoadedCharacter {
  const root = gltf.scene;
  const converted = new Map<THREE.Material, THREE.Material>();

  const bones: ThrowBones = {
    chest: null,
    head: null,
    upperArmR: null,
    forearmR: null,
    handR: null,
    staticStick: null,
  };

  root.traverse((child) => {
    const clean = child.name.replaceAll(".", "");
    if (clean === "chest") bones.chest = child;
    else if (clean === "head") bones.head = child;
    else if (clean === "upper_armR") bones.upperArmR = child;
    else if (clean === "forearmR") bones.forearmR = child;
    else if (clean === "handR") bones.handR = child;
    else if (clean === "Walking_Stick") bones.staticStick = child;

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

  const box = new THREE.Box3().setFromObject(root);
  const height = Math.max(0.5, box.max.y - box.min.y);
  const minY = Number.isFinite(box.min.y) ? box.min.y : 0;

  const mixer = new THREE.AnimationMixer(root);
  const actions: Record<string, THREE.AnimationAction> = {};
  for (const clip of gltf.animations) {
    actions[clip.name] = mixer.clipAction(clip);
  }

  let activeClip = "";
  if (actions.Idle) {
    actions.Idle.play();
    activeClip = "Idle";
  } else {
    const first = gltf.animations[0]?.name;
    if (first && actions[first]) {
      actions[first].play();
      activeClip = first;
    }
  }

  return { root, mixer, actions, bones, height, minY, activeClip };
}

// 3D Wooden Walking Stick (Lathi) for Gandhiji — curved handle + brass tip.
function StickMesh() {
  return (
    <group rotation={[0, 0, Math.PI / 2]}>
      {/* Main wooden shaft */}
      <mesh>
        <cylinderGeometry args={[0.048, 0.036, 1.55, 7]} />
        <meshLambertMaterial color="#8b522a" />
      </mesh>
      {/* Gleaming brass ferrule tip */}
      <mesh position={[0, -0.78, 0]}>
        <cylinderGeometry args={[0.04, 0.034, 0.14, 7]} />
        <meshLambertMaterial color="#f2c459" />
      </mesh>
      {/* Curved walking-stick hook handle */}
      <mesh position={[-0.14, 0.77, 0]} rotation={[0, 0, 0]}>
        <torusGeometry args={[0.14, 0.044, 6, 10, Math.PI]} />
        <meshLambertMaterial color="#73411e" />
      </mesh>
      {/* Subtle dark grip wrap */}
      <mesh position={[0, 0.35, 0]}>
        <cylinderGeometry args={[0.052, 0.05, 0.2, 7]} />
        <meshLambertMaterial color="#593017" />
      </mesh>
    </group>
  );
}

// 3D Executive Gold-Trimmed Pen for Donald Trump — navy barrel, gold clip & band, chrome nib.
function PenMesh() {
  return (
    <group rotation={[0, 0, -Math.PI / 2]}>
      {/* Glossy royal navy pen barrel */}
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.055, 0.052, 1.15, 8]} />
        <meshLambertMaterial color="#1f2f5c" />
      </mesh>
      {/* Gold center ring */}
      <mesh position={[0, -0.08, 0]}>
        <cylinderGeometry args={[0.064, 0.064, 0.09, 8]} />
        <meshLambertMaterial color="#f4c553" />
      </mesh>
      {/* Gold top finial cap */}
      <mesh position={[0, 0.65, 0]}>
        <cylinderGeometry args={[0.048, 0.058, 0.1, 8]} />
        <meshLambertMaterial color="#f4c553" />
      </mesh>
      {/* Gold pocket clip along the cap */}
      <mesh position={[0.072, 0.36, 0]}>
        <boxGeometry args={[0.025, 0.42, 0.032]} />
        <meshLambertMaterial color="#f4c553" />
      </mesh>
      {/* Polished silver grip section */}
      <mesh position={[0, -0.58, 0]}>
        <cylinderGeometry args={[0.048, 0.028, 0.18, 8]} />
        <meshLambertMaterial color="#dde5f2" />
      </mesh>
      {/* Writing tip cone */}
      <mesh position={[0, -0.74, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.028, 0.16, 8]} />
        <meshLambertMaterial color="#1c212b" />
      </mesh>
    </group>
  );
}

// Single-draw-call vertex-colored sunset sky dome matching the game's royal lavender UI.
function buildSkyDomeGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(150, 16, 12);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cZenith = new THREE.Color(SKY_ZENITH);
  const cMid = new THREE.Color(SKY_MID);
  const cHorizon = new THREE.Color(SKY_HORIZON);
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const ny = Math.max(0, Math.min(1, (pos.getY(i) + 12) / 110));
    if (ny < 0.38) {
      tmp.lerpColors(cHorizon, cMid, ny / 0.38);
    } else {
      tmp.lerpColors(cMid, cZenith, (ny - 0.38) / 0.62);
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

function buildTerrainGeometries(points: number[][]): {
  earthGeo: THREE.BufferGeometry;
  grassGeo: THREE.BufferGeometry;
  trimGeo: THREE.BufferGeometry;
} {
  const sampled: [number, number][] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const steps = 6;
    for (let s = i === 1 ? 0 : 1; s <= steps; s++) {
      const u = s / steps;
      const e = u * u * (3 - 2 * u);
      sampled.push([a[0] + (b[0] - a[0]) * u, -(a[1] + (b[1] - a[1]) * e)]);
    }
  }

  const earthShape = new THREE.Shape();
  earthShape.moveTo(sampled[0][0], -2600);
  for (const [x, y] of sampled) earthShape.lineTo(x, y - 4);
  earthShape.lineTo(sampled[sampled.length - 1][0], -2600);
  earthShape.closePath();

  const earthGeo = new THREE.ExtrudeGeometry(earthShape, {
    depth: 92,
    bevelEnabled: false,
    curveSegments: 1,
  });
  earthGeo.translate(0, 0, -92);

  const ePos = earthGeo.attributes.position;
  const eColors = new Float32Array(ePos.count * 3);
  const cTop = new THREE.Color("#b86b54");
  const cBot = new THREE.Color("#48283c");
  const tmp = new THREE.Color();
  for (let i = 0; i < ePos.count; i++) {
    const t = Math.max(0, Math.min(1, (-450 - ePos.getY(i)) / 780));
    tmp.lerpColors(cTop, cBot, t);
    eColors[i * 3] = tmp.r;
    eColors[i * 3 + 1] = tmp.g;
    eColors[i * 3 + 2] = tmp.b;
  }
  earthGeo.setAttribute("color", new THREE.BufferAttribute(eColors, 3));

  const grassShape = new THREE.Shape();
  grassShape.moveTo(sampled[0][0], sampled[0][1] - 42);
  for (const [x, y] of sampled) grassShape.lineTo(x, y + 6);
  for (let i = sampled.length - 1; i >= 0; i--) {
    grassShape.lineTo(sampled[i][0], sampled[i][1] - 42);
  }
  grassShape.closePath();

  const grassGeo = new THREE.ExtrudeGeometry(grassShape, {
    depth: 100,
    bevelEnabled: false,
    curveSegments: 1,
  });
  grassGeo.translate(0, 0, -94);

  const trimShape = new THREE.Shape();
  trimShape.moveTo(sampled[0][0], sampled[0][1] - 48);
  for (const [x, y] of sampled) trimShape.lineTo(x, y - 38);
  for (let i = sampled.length - 1; i >= 0; i--) {
    trimShape.lineTo(sampled[i][0], sampled[i][1] - 48);
  }
  trimShape.closePath();

  const trimGeo = new THREE.ExtrudeGeometry(trimShape, {
    depth: 102,
    bevelEnabled: false,
    curveSegments: 1,
  });
  trimGeo.translate(0, 0, -95);

  return { earthGeo, grassGeo, trimGeo };
}

function BattleSceneContent({
  sceneStateRef,
  terrainPoints,
  playerHero,
  opponentHero,
  onReady,
  onFail,
}: {
  sceneStateRef: MutableRefObject<BattleScene3DState>;
  terrainPoints: number[][];
  playerHero: HeroId;
  opponentHero: HeroId;
  onReady: () => void;
  onFail: (message: string) => void;
}) {
  "use no memo";
  const { camera } = useThree();
  const [arenaRoot, setArenaRoot] = useState<THREE.Object3D | null>(null);
  const [chars, setChars] = useState<[LoadedCharacter | null, LoadedCharacter | null]>([null, null]);

  const activeClipsRef = useRef<[string, string]>(["", ""]);
  const staticStickRefs = useRef<[THREE.Object3D | null, THREE.Object3D | null]>([null, null]);
  const armPoseRef = useRef<[number, number]>([0, 0]);
  const elbowPoseRef = useRef<[number, number]>([0, 0]);
  const chestPoseRef = useRef<[number, number]>([0, 0]);
  const cloudNodesRef = useRef<{ obj: THREE.Object3D; baseX: number }[]>([]);
  const planeRef = useRef<THREE.Group | null>(null);
  const gameLayerRef = useRef<THREE.Group | null>(null);
  const fighterRefs = useRef<[THREE.Group | null, THREE.Group | null]>([null, null]);
  const modelOffsetsRef = useRef<[THREE.Group | null, THREE.Group | null]>([null, null]);
  const shadowRefs = useRef<[THREE.Mesh | null, THREE.Mesh | null]>([null, null]);
  const heldStickRef = useRef<THREE.Group | null>(null);
  const heldPenRef = useRef<THREE.Group | null>(null);
  const flyingStickRef = useRef<THREE.Group | null>(null);
  const flyingPenRef = useRef<THREE.Group | null>(null);
  const impactRef = useRef<THREE.Mesh | null>(null);
  const sparkRefs = useRef<(THREE.Mesh | null)[]>([]);
  const guideRefs = useRef<(THREE.Mesh | null)[]>([]);
  const trailRefs = useRef<(THREE.Mesh | null)[]>([]);

  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);
  const tmpEuler = useMemo(() => new THREE.Euler(), []);
  const handLocalPos = useMemo(() => new THREE.Vector3(), []);

  const smoothX = useRef(0);
  const smoothY = useRef(0);
  const elapsedRef = useRef(0);
  const callbacksRef = useRef({ onReady, onFail });

  useEffect(() => {
    callbacksRef.current = { onReady, onFail };
  }, [onReady, onFail]);

  const skyGeo = useMemo(() => buildSkyDomeGeometry(), []);
  const terrainGeos = useMemo(() => buildTerrainGeometries(terrainPoints), [terrainPoints]);

  useEffect(() => {
    return () => {
      skyGeo.dispose();
      terrainGeos.earthGeo.dispose();
      terrainGeos.grassGeo.dispose();
      terrainGeos.trimGeo.dispose();
    };
  }, [skyGeo, terrainGeos]);

  useEffect(() => {
    let active = true;
    let loadedArena: THREE.Object3D | null = null;
    let loadedPlayer: LoadedCharacter | null = null;
    let loadedCpu: LoadedCharacter | null = null;

    Promise.all([
      loadGlbFromModule(arenaBgModel),
      loadGlbFromModule(heroModelModule(playerHero)),
      loadGlbFromModule(heroModelModule(opponentHero)),
    ])
      .then(([bgGltf, pGltf, cGltf]) => {
        if (!active) {
          disposeObjectTree(bgGltf.scene);
          disposeObjectTree(pGltf.scene);
          disposeObjectTree(cGltf.scene);
          return;
        }

        const clouds: { obj: THREE.Object3D; baseX: number }[] = [];
        const converted = new Map<THREE.Material, THREE.Material>();

        bgGltf.scene.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.castShadow = false;
            child.receiveShadow = false;
            const remap = (mat: THREE.Material) => {
              const existing = converted.get(mat);
              if (existing) return existing;
              const tintHex = ARENA_THEME_COLORS[mat.name];
              const fast = toFastLambert(mat, true, tintHex);
              converted.set(mat, fast);
              return fast;
            };
            child.material = Array.isArray(child.material) ? child.material.map(remap) : remap(child.material);
            if (child.name.startsWith("Cloud_")) {
              clouds.push({ obj: child, baseX: child.position.x });
            }
          }
        });

        cloudNodesRef.current = clouds;
        loadedArena = bgGltf.scene;
        loadedPlayer = buildCharacter(pGltf);
        loadedCpu = buildCharacter(cGltf);
        activeClipsRef.current = [loadedPlayer.activeClip, loadedCpu.activeClip];
        staticStickRefs.current = [loadedPlayer.bones.staticStick, loadedCpu.bones.staticStick];

        setArenaRoot(loadedArena);
        setChars([loadedPlayer, loadedCpu]);
        callbacksRef.current.onReady();
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : String(error);
        callbacksRef.current.onFail(message);
      });

    return () => {
      active = false;
      cloudNodesRef.current = [];
      if (loadedArena) disposeObjectTree(loadedArena);
      if (loadedPlayer) {
        loadedPlayer.mixer.stopAllAction();
        disposeObjectTree(loadedPlayer.root);
      }
      if (loadedCpu) {
        loadedCpu.mixer.stopAllAction();
        disposeObjectTree(loadedCpu.root);
      }
    };
  }, [playerHero, opponentHero]);

  useFrame((_, delta) => {
    const dt = Math.min(0.05, delta);
    elapsedRef.current += dt;
    const t = elapsedRef.current;
    const live = sceneStateRef.current;
    const cam = live.camera;

    const centerNorm = (cam.x + cam.width / 2) / 3600 - 0.5;
    const verticalShift = Math.max(-0.5, Math.min(0.5, (80 - cam.y) / 1400));
    const desiredX = centerNorm * 10;
    const desiredY = verticalShift * 2.5;
    const lerp = 1 - Math.exp(-8 * dt);

    smoothX.current += (desiredX - smoothX.current) * lerp;
    smoothY.current += (desiredY - smoothY.current) * lerp;

    const shakeWorld = live.shake * 0.035;
    camera.position.set(
      BASE_CAM_X + smoothX.current + shakeWorld,
      BASE_CAM_Y + smoothY.current,
      BASE_CAM_Z,
    );
    camera.lookAt(smoothX.current * 0.65, BASE_LOOK_Y + smoothY.current * 0.4, BASE_LOOK_Z);

    const plane = planeRef.current;
    const gameLayer = gameLayerRef.current;
    if (plane && gameLayer) {
      forwardVec.set(0, 0, -1).applyQuaternion(camera.quaternion);
      plane.position.copy(camera.position).addScaledVector(forwardVec, GAME_PLANE_DEPTH);
      plane.quaternion.copy(camera.quaternion);

      const frustumH = 2 * GAME_PLANE_DEPTH * Math.tan(CAM_FOV_RAD / 2);
      const unitScale = frustumH / Math.max(1, cam.height);
      gameLayer.scale.setScalar(unitScale);
      gameLayer.position.set(
        -(cam.x + cam.width / 2) * unitScale,
        (cam.y + cam.height / 2) * unitScale,
        0,
      );
    }

    const clouds = cloudNodesRef.current;
    for (let i = 0; i < clouds.length; i++) {
      clouds[i].obj.position.x = clouds[i].baseX + Math.sin(t * 0.14 + i) * 1.5;
    }

    const activeHero: HeroId = live.turn === 0 ? playerHero : opponentHero;
    const activeUsesStick = isStickHero(activeHero);
    let showHeldStick = false;
    let showHeldPen = false;

    for (const side of [0, 1] as const) {
      const char = chars[side];
      const group = fighterRefs.current[side];
      const inner = modelOffsetsRef.current[side];
      const shadow = shadowRefs.current[side];
      const body = live.bodies[side];
      const hero = side === 0 ? playerHero : opponentHero;
      const usesStick = isStickHero(hero);
      if (!char || !group || !inner) continue;

      group.position.set(body.x, -body.y + 6, 12);
      const s = CHARACTER_WORLD_HEIGHT / char.height;
      group.scale.setScalar(s);

      const baseYaw = side === 0 ? Math.PI / 2 - 0.36 : -Math.PI / 2 + 0.36;
      const isTurn = live.turn === side;
      let hitSnap = 0;
      if (live.lastHitSide === side && live.lastHitAge < 0.55) {
        // Fast snap back then damped spring recovery for juicy hit feel.
        const u = live.lastHitAge / 0.55;
        hitSnap = Math.exp(-u * 4.2) * Math.cos(u * Math.PI * 2.2);
      }
      const hitLean = (side === 0 ? 1 : -1) * hitSnap * 0.38;

      // Javelin-style ("ભાલો") throw pose on BOTH sides!
      // Positive pitch raises & draws the arm cleanly BACK behind the shoulder (never across the face).
      const angleNorm = Math.max(0, Math.min(1, (body.aimAngle - 18) / 60));
      const powerNorm = Math.max(0, Math.min(1, (body.aimPower - 20) / 80));
      const liveStrength = body.pullActive && body.pullValid ? Math.max(0.25, body.pullStrength) : 0.4 + powerNorm * 0.6;

      let targetArmPitch = 0;
      let targetElbowBend = 0;
      let targetChestTwist = 0;
      let targetHeadTilt = 0;
      let blendSpeed = 10;

      if (isTurn && (live.phase === "aim" || live.phase === "enemy")) {
        // Cocked back behind the shoulder, angled cleanly with the exact launch angle (18°..78°).
        targetArmPitch = 0.85 + angleNorm * 0.95 + liveStrength * 0.35;
        targetElbowBend = 0.25 + liveStrength * 0.25;
        targetChestTwist = 0.16 + liveStrength * 0.2;
        targetHeadTilt = -0.1 - angleNorm * 0.18;
        blendSpeed = body.pullActive ? 14 : 10;
      } else if (isTurn && live.phase === "windup") {
        const u = live.windupProgress;
        if (u < 0.4) {
          const e = u / 0.4;
          targetArmPitch = 1.6 + angleNorm * 0.5 + 0.35 * e;
          targetElbowBend = 0.5;
          targetChestTwist = 0.38;
          targetHeadTilt = -0.15;
        } else {
          // Explosive forward javelin release whip over the shoulder!
          const r = (u - 0.4) / 0.6;
          const ease = r * r * (3 - 2 * r);
          targetArmPitch = 2.05 - ease * 3.15;
          targetElbowBend = 0.5 * (1 - ease);
          targetChestTwist = 0.38 - ease * 0.82;
          targetHeadTilt = -0.12 + ease * 0.14;
        }
        blendSpeed = 24;
      } else if (isTurn && live.phase === "flight" && live.flightAge < 0.55) {
        const settle = live.flightAge / 0.55;
        targetArmPitch = -0.95 * (1 - settle);
        targetChestTwist = -0.32 * (1 - settle);
        blendSpeed = 9;
      }

      const smooth = 1 - Math.exp(-blendSpeed * dt);
      const nextArm = armPoseRef.current[side] + (targetArmPitch - armPoseRef.current[side]) * smooth;
      const nextElbow = elbowPoseRef.current[side] + (targetElbowBend - elbowPoseRef.current[side]) * smooth;
      const nextChest = chestPoseRef.current[side] + (targetChestTwist - chestPoseRef.current[side]) * smooth;
      armPoseRef.current[side] = nextArm;
      elbowPoseRef.current[side] = nextElbow;
      chestPoseRef.current[side] = nextChest;

      group.rotation.set(0, 0, -((body.angle * Math.PI) / 180) + hitLean);
      inner.position.y = -char.minY;
      inner.rotation.set(0, baseYaw, 0);

      if (shadow) {
        shadow.position.set(0, 0.02, 0);
        const fade = Math.max(0.25, 1 - body.lift * 0.008);
        shadow.scale.set(1.2 * fade, 0.36 * fade, 1);
      }

      // Hide Gandhiji's static left-hand walking stick while he is holding/throwing it!
      const staticStick = staticStickRefs.current[side];
      if (staticStick) {
        const stickThrown = isTurn && usesStick && (body.holdingCup || live.phase === "flight");
        staticStick.visible = !stickThrown;
      }

      const nextClip = pickActionName(char.actions, side, live);
      const currentClip = activeClipsRef.current[side];
      if (nextClip && nextClip !== currentClip) {
        const prev = char.actions[currentClip];
        const next = char.actions[nextClip];
        if (next) {
          next.reset().fadeIn(0.22).play();
          prev?.fadeOut(0.22);
          activeClipsRef.current[side] = nextClip;
        }
      }
      char.mixer.update(dt);

      const { upperArmR, forearmR, chest, head, handR } = char.bones;
      if (upperArmR && Math.abs(nextArm) > 0.01) {
        // Keep arm raised cleanly out to the side/back so it never clips through face or torso.
        tmpEuler.set(nextArm, 0, 0.28 * Math.min(1, Math.abs(nextArm)));
        tmpQuat.setFromEuler(tmpEuler);
        upperArmR.quaternion.multiply(tmpQuat);
      }
      if (forearmR && Math.abs(nextElbow) > 0.01) {
        tmpEuler.set(nextElbow, 0, 0);
        tmpQuat.setFromEuler(tmpEuler);
        forearmR.quaternion.multiply(tmpQuat);
      }
      if (chest && Math.abs(nextChest) > 0.01) {
        tmpEuler.set(0, nextChest, 0);
        tmpQuat.setFromEuler(tmpEuler);
        chest.quaternion.multiply(tmpQuat);
      }
      if (head) {
        const hitTilt = live.lastHitSide === side && live.lastHitAge < 0.55 ? -0.42 * hitSnap : 0;
        const totalHeadTilt = targetHeadTilt + hitTilt;
        if (Math.abs(totalHeadTilt) > 0.01) {
          tmpEuler.set(totalHeadTilt, 0, 0);
          tmpQuat.setFromEuler(tmpEuler);
          head.quaternion.multiply(tmpQuat);
        }
      }

      // Hold the character's Stick / Pen completely STILL (zero spinning or wobble).
      if (isTurn && body.holdingCup && handR && gameLayer) {
        const heldObj = usesStick ? heldStickRef.current : heldPenRef.current;
        if (heldObj) {
          group.updateWorldMatrix(true, true);
          handR.getWorldPosition(handLocalPos);
          gameLayer.worldToLocal(handLocalPos);
          heldObj.position.copy(handLocalPos);
          heldObj.position.y += 6;
          // Fixed locked angle facing the opponent — never rotates wildly or spins!
          heldObj.rotation.set(0, 0, side === 0 ? 0.35 : Math.PI - 0.35);
          if (usesStick) showHeldStick = true;
          else showHeldPen = true;
        }
      }
    }

    if (heldStickRef.current) heldStickRef.current.visible = showHeldStick;
    if (heldPenRef.current) heldPenRef.current.visible = showHeldPen;

    // Show the active character's unique flying 3D projectile (Stick for Gandhiji, Pen for Trump).
    const flyStick = flyingStickRef.current;
    const flyPen = flyingPenRef.current;
    const activeFly = activeUsesStick ? flyStick : flyPen;
    const inactiveFly = activeUsesStick ? flyPen : flyStick;
    if (inactiveFly) inactiveFly.visible = false;
    if (activeFly) {
      activeFly.visible = live.shot.visible;
      if (live.shot.visible) {
        activeFly.position.set(live.shot.x, -live.shot.y, 18);
        // Locked straight flight orientation — zero spinning or wobbling in mid-air.
        activeFly.rotation.set(0, 0, live.turn === 0 ? 0.2 : Math.PI - 0.2);
      }
    }

    // Bright golden 3D aim guide dots.
    const guide = live.guide;
    const guideLen = guide.length;
    for (let i = 0; i < GUIDE_DOT_COUNT; i++) {
      const dot = guideRefs.current[i];
      if (!dot) continue;
      if (guideLen > 0) {
        const pt = guide[Math.floor((i / GUIDE_DOT_COUNT) * guideLen)];
        dot.visible = true;
        dot.position.set(pt[0], -pt[1], 16);
        dot.scale.setScalar(1.05 - (i / GUIDE_DOT_COUNT) * 0.45);
      } else if (dot.visible) {
        dot.visible = false;
      }
    }

    // 3D projectile trail.
    const trail = live.trail;
    const trailLen = live.shot.visible ? trail.length : 0;
    for (let i = 0; i < TRAIL_DOT_COUNT; i++) {
      const dot = trailRefs.current[i];
      if (!dot) continue;
      if (trailLen > 0) {
        const pt = trail[Math.floor((i / TRAIL_DOT_COUNT) * trailLen)];
        dot.visible = true;
        dot.position.set(pt[0], -pt[1], 15);
      } else if (dot.visible) {
        dot.visible = false;
      }
    }

    // 3D impact burst ring + crisp flying sparks on hit.
    const impact = impactRef.current;
    if (impact) {
      impact.visible = live.impact.active;
      if (live.impact.active) {
        const age = live.impact.age;
        impact.position.set(live.impact.x, -live.impact.y, 22);
        impact.scale.setScalar(0.55 + age * 4.2);
        const mat = impact.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 0.92 - age * 2.1);
      }
    }
    for (let i = 0; i < 6; i++) {
      const spark = sparkRefs.current[i];
      if (!spark) continue;
      spark.visible = live.impact.active && live.impact.age < 0.5;
      if (spark.visible) {
        const age = live.impact.age;
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const dist = age * 360;
        spark.position.set(live.impact.x + Math.cos(a) * dist, -live.impact.y + Math.sin(a) * dist - age * age * 260, 23);
        const sc = Math.max(0.1, 1.2 - age * 2.2);
        spark.scale.setScalar(sc);
      }
    }
  });

  return (
    <>
      <color attach="background" args={[SKY_MID]} />
      <fog attach="fog" args={[FOG_COLOR, 54, 130]} />
      <mesh geometry={skyGeo}>
        <meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} fog={false} />
      </mesh>
      <hemisphereLight args={["#ffdfcf", "#5a3d6b", 1.35]} />
      <directionalLight position={[26, 34, 28]} intensity={1.35} color="#ffe7ba" />

      {arenaRoot ? <primitive object={arenaRoot} /> : null}

      <group ref={planeRef}>
        <group ref={gameLayerRef}>
          <mesh geometry={terrainGeos.earthGeo}>
            <meshLambertMaterial vertexColors flatShading />
          </mesh>
          <mesh geometry={terrainGeos.trimGeo}>
            <meshBasicMaterial color="#e8b85a" />
          </mesh>
          <mesh geometry={terrainGeos.grassGeo}>
            <meshLambertMaterial color="#67ad42" flatShading />
          </mesh>

          {([0, 1] as const).map((side) => {
            const char = chars[side];
            return (
              <group key={side} ref={(node) => { fighterRefs.current[side] = node; }}>
                <mesh
                  ref={(node) => { shadowRefs.current[side] = node; }}
                  position={[0, 0.02, 0]}
                  rotation={[-Math.PI / 2, 0, 0]}
                  scale={[1.2, 0.36, 1]}
                >
                  <circleGeometry args={[0.42, 10]} />
                  <meshBasicMaterial color="#2b1a2e" transparent opacity={0.38} depthWrite={false} />
                </mesh>
                <group ref={(node) => { modelOffsetsRef.current[side] = node; }}>
                  {char ? <primitive object={char.root} /> : null}
                </group>
              </group>
            );
          })}

          {/* Gandhiji's 3D Wooden Walking Stick (held & flying) */}
          <group ref={heldStickRef} visible={false} scale={98}>
            <StickMesh />
          </group>
          <group ref={flyingStickRef} visible={false} scale={112}>
            <StickMesh />
          </group>

          {/* Donald Trump's 3D Gold-Clipped Executive Pen (held & flying) */}
          <group ref={heldPenRef} visible={false} scale={92}>
            <PenMesh />
          </group>
          <group ref={flyingPenRef} visible={false} scale={108}>
            <PenMesh />
          </group>

          {/* Bright golden 3D Aim guide dots */}
          {Array.from({ length: GUIDE_DOT_COUNT }, (_, i) => (
            <mesh key={`g-${i}`} ref={(node) => { guideRefs.current[i] = node; }} visible={false}>
              <sphereGeometry args={[12, 6, 6]} />
              <meshBasicMaterial color={i % 2 === 0 ? "#ffe169" : "#fff7dc"} />
            </mesh>
          ))}

          {/* 3D Trail dots */}
          {Array.from({ length: TRAIL_DOT_COUNT }, (_, i) => (
            <mesh key={`t-${i}`} ref={(node) => { trailRefs.current[i] = node; }} visible={false}>
              <sphereGeometry args={[7, 5, 5]} />
              <meshBasicMaterial color="#ffe2a4" transparent opacity={0.85} />
            </mesh>
          ))}

          {/* 3D Impact ring + hit sparks */}
          <mesh ref={impactRef} visible={false}>
            <ringGeometry args={[36, 56, 14]} />
            <meshBasicMaterial color="#ffdc8a" transparent opacity={0.9} side={THREE.DoubleSide} />
          </mesh>
          {Array.from({ length: 6 }, (_, i) => (
            <mesh key={`sp-${i}`} ref={(node) => { sparkRefs.current[i] = node; }} visible={false}>
              <sphereGeometry args={[10, 5, 5]} />
              <meshBasicMaterial color={i % 2 === 0 ? "#ffe169" : "#ff8c66"} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  );
}

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; onError: (message: string) => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error.message);
  }

  render() {
    if (this.state.failed) return this.props.fallback;
    return this.props.children;
  }
}

export const BattleScene3D = memo(function BattleScene3D({
  sceneStateRef,
  terrainPoints,
  playerHero,
  opponentHero,
  fallbackSource,
  onLoad,
  onError,
}: {
  sceneStateRef: MutableRefObject<BattleScene3DState>;
  terrainPoints: number[][];
  playerHero: HeroId;
  opponentHero: HeroId;
  fallbackSource: number;
  onLoad: () => void;
  onError: (message: string) => void;
}) {
  "use no memo";
  const [fallback, setFallback] = useState(false);

  const handleFail = (message: string) => {
    if (__DEV__) {
      console.warn(`3D battle scene failed, falling back to 2D backdrop: ${message}`);
    }
    setFallback(true);
    onError(message);
  };

  if (fallback) {
    return (
      <View pointerEvents="none" style={styles.root}>
        <Image
          source={fallbackSource}
          loading="eager"
          accessible={false}
          resizeMode="cover"
          fadeDuration={0}
          onLoad={onLoad}
          onError={() => onLoad()}
          style={styles.fill}
        />
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={styles.root}>
      <CanvasErrorBoundary
        onError={handleFail}
        fallback={
          <Image
            source={fallbackSource}
            loading="eager"
            accessible={false}
            resizeMode="cover"
            fadeDuration={0}
            onLoad={onLoad}
            onError={() => onLoad()}
            style={styles.fill}
          />
        }
      >
        <Canvas
          style={styles.fill}
          dpr={1}
          shadows={false}
          camera={{ position: [BASE_CAM_X, BASE_CAM_Y, BASE_CAM_Z], fov: CAM_FOV, near: 0.5, far: 180 }}
          gl={{ antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false }}
          onCreated={({ gl }) => {
            gl.toneMapping = THREE.NoToneMapping;
          }}
        >
          <BattleSceneContent
            sceneStateRef={sceneStateRef}
            terrainPoints={terrainPoints}
            playerHero={playerHero}
            opponentHero={opponentHero}
            onReady={onLoad}
            onFail={handleFail}
          />
        </Canvas>
      </CanvasErrorBoundary>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: SKY_MID },
  fill: { width: "100%", height: "100%" },
});
