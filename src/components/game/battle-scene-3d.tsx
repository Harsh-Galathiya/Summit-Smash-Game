/* eslint-disable react/no-unknown-property */
import { useFrame, useThree } from "@react-three/fiber";
import { Component, memo, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import * as THREE from "three";
import { type ArenaId, type HeroId } from "@/game/podium/catalog";
import { introTime, introTurnaround } from "@/game/podium/battle";
import { dropTime, followMotion, motionTarget, restMotion, towardCamera, type BattlePhase, type HitZone, type Motion } from "@/game/podium/fighter-motion";
import type { Look } from "@/game/podium/profile-data";
import type { Camera } from "@/game/podium/rules";
import { giantScale, type ThrowId } from "@/game/podium/specials";
import { spectatorSpots } from "@/game/podium/spectators";
import { arenaThemes, buildArenaScenery, landmarkDepth, starShape } from "./arena-scenery";
import { AnimalCrowd, softShadow } from "./animal-crowd";
import { painted, paintedBatch } from "./cartoon-material";
import { PowerShow } from "./power-effects";
import { fetchFighter } from "./fighter-wardrobe";
import { PropMesh, carried } from "./hero-prop";
import { balloonShape, birdShape, pocketShape } from "./funny-parts";
import { buildPlayGround } from "./play-ground";
import { BattleSceneFallback } from "./battle-scene-fallback";
import { disposeObjectTree, dressFighter, propPlace, propSize, setVisible, skipWhenHidden, type LoadedCharacter } from "./fighter-model";
import { GameCanvas } from "./game-canvas";
import { loadGlbFromModule } from "./load-glb";

import palaceModel from "../../../assets/models/arenas/palace.glb";
import greatWallModel from "../../../assets/models/arenas/great-wall.glb";
import tajMahalModel from "../../../assets/models/arenas/taj-mahal.glb";
import libertyHarborModel from "../../../assets/models/arenas/liberty-harbor.glb";
import colosseumModel from "../../../assets/models/arenas/colosseum.glb";
import eiffelTowerModel from "../../../assets/models/arenas/eiffel-tower.glb";

const landmarkModels: Record<ArenaId, number> = {
  palace: palaceModel,
  "great-wall": greatWallModel,
  "taj-mahal": tajMahalModel,
  "liberty-harbor": libertyHarborModel,
  colosseum: colosseumModel,
  "eiffel-tower": eiffelTowerModel,
};

const BASE_CAM_X = 0;
const BASE_CAM_Y = 9.5;
const BASE_CAM_Z = 28;
// Nearly level, so the horizon sits low and the whole landmark fits under the health bars.
const BASE_LOOK_Y = 9;
const BASE_LOOK_Z = -20;
const CAM_FOV = 46;
const CAM_FOV_RAD = (CAM_FOV * Math.PI) / 180;
const GAME_PLANE_DEPTH = 14;
const CHARACTER_WORLD_HEIGHT = 315;

const GUIDE_DOT_COUNT = 20;
const TRAIL_DOT_COUNT = 18;
const GHOST_DOT_COUNT = 30;
const DRIFT_COUNT = 22;
const CONFETTI_COUNT = 70;
const STAR_COUNT = 5;
const BIRD_COUNT = 3;
const POCKET_COUNT = 9;
const PUFFS_EACH = 9;
const PUFF_COUNT = PUFFS_EACH * 3;
/** A knocked-out body meets the ground this long after the hit. */
const THUD_TIME = 0.95;
/** The winner starts juggling when the camera reaches them. */
const JUGGLE_TIME = 1.9;
const SPARK_COUNT = 12;
/** Two fighters, three animals and the object in the air. */
const SHADOW_COUNT = 6;
/** Colours of each fighter's throw: the trail, and what bursts when it lands. */
const THROW_COLORS: Record<HeroId, [string, string]> = {
  chai: ["#c8793a", "#fff3dc"], rival: ["#ffd23f", "#5b7be0"], scout: ["#ff6fb0", "#6fca55"], santa: ["#ff5a68", "#62d98a"], rahul: ["#ffe6a8", "#d9a663"], modi: ["#ffe27a", "#6fbf4a"],
};
const CONFETTI_COLORS = ["#ffd23f", "#ff5d73", "#4fc3f7", "#8bd450", "#c58bff", "#ffffff"];

export type Character3DSnapshot = {
  x: number;
  y: number;
  angle: number;
  lift: number;
  pullActive: boolean;
  pullValid: boolean;
  pullStrength: number;
  aimAngle: number;
  aimPower: number;
  holdingCup: boolean;
  vx: number;
  hp: number;
  /** Launch point for the current aim, in game pixels. */
  gripX: number;
  gripY: number;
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
  lastHitZone: HitZone;
  lastMissSide: number | null;
  lastMissAge: number;
  bodies: [Character3DSnapshot, Character3DSnapshot];
  shot: { x: number; y: number; vx: number; vy: number; age: number; visible: boolean };
  lastPath: number[][];
  guide: number[][];
  trail: number[][];
  impact: { x: number; y: number; age: number; active: boolean; vx: number; vy: number; type: "fighter" | "ground" | "miss" };
  /** Who is speaking, how loud right now (0..1), and whether the bubble is still up. */
  voiceSide: number;
  voice: number;
  speaking: boolean;
  /** Trick used by the throw being aimed or flying. */
  special: ThrowId | null;
  bounceAge: number;
  dizzy: [boolean, boolean];
  /** Left by weapon powers: turns to burn, frozen in ice, guarded by flowers. */
  burn: [number, number];
  frozen: [boolean, boolean];
  shield: [boolean, boolean];
  wind: number;
  /** Animal the current miss landed next to, or -1. */
  startled: number;
  /** Seconds left of the opening, or -99 once it is over. */
  introLeft: number;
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
  lastHitZone: "body",
  lastMissSide: null,
  lastMissAge: 99,
  bodies: [
    { x: 520, y: groundHeight(520), angle: 0, lift: 0, pullActive: false, pullValid: false, pullStrength: 0, aimAngle: 44, aimPower: 72, holdingCup: true, vx: 0, hp: 100, gripX: 560, gripY: groundHeight(520) - 300 },
    { x: 3080, y: groundHeight(3080), angle: 0, lift: 0, pullActive: false, pullValid: false, pullStrength: 0, aimAngle: 42, aimPower: 76, holdingCup: false, vx: 0, hp: 100, gripX: 3040, gripY: groundHeight(3080) - 300 },
  ],
  shot: { x: 0, y: 0, vx: 0, vy: 0, age: 0, visible: false },
  lastPath: [],
  guide: [],
  trail: [],
  impact: { x: 0, y: 0, age: 0, active: false, vx: 0, vy: 0, type: "miss" },
  voiceSide: 0,
  voice: 0,
  speaking: false,
  special: null,
  bounceAge: 99,
  dizzy: [false, false],
  burn: [0, 0],
  frozen: [false, false],
  shield: [false, false],
  wind: 0,
  startled: -1,
  introLeft: introTime,
  groundHeight,
});

function pickActionName(
  actions: Record<string, THREE.AnimationAction>,
  side: 0 | 1,
  state: BattleScene3DState,
): string {
  const has = (name: string) => Boolean(actions[name]);
  if (state.speaking && state.voiceSide === side && state.winner === null && (state.phase === "aim" || state.phase === "enemy") && has("Talk")) return "Talk";
  return has("Idle") ? "Idle" : Object.keys(actions)[0] ?? "";
}

/** Back to the plain standing clip, whatever the last match ended with. */
function rest({ actions, mixer, activeClip, staticStick }: LoadedCharacter) {
  mixer.stopAllAction();
  actions[activeClip]?.reset().play();
  setVisible(staticStick, true);
}

/** Backward steps under a knockback slide. */
function stumble(walk: THREE.AnimationAction | undefined, amount: number) {
  if (!walk) return;
  if (amount > 0.02) {
    if (!walk.isRunning()) walk.reset().play();
    walk.timeScale = -1.9;
    walk.setEffectiveWeight(amount * 3);
  } else if (walk.isRunning()) walk.stop();
}

const spot = new THREE.Object3D();
/** Position one copy inside a batch that draws in a single call. */
function placeInstance(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, scale: number, turn = 0, tilt = 0) {
  spot.position.set(x, y, z);
  spot.rotation.set(tilt, tilt * 0.7, turn);
  spot.scale.setScalar(scale);
  spot.updateMatrix();
  mesh.setMatrixAt(i, spot.matrix);
}
function showInstances(mesh: THREE.InstancedMesh | null, count: number) {
  if (!mesh) return;
  mesh.count = count;
  mesh.visible = count > 0;
  if (count) mesh.instanceMatrix.needsUpdate = true;
}
/**
 * Shows everything that is hidden or out of the picture for one frame, behind the loading screen. The graphics
 * chip then has every shader and shape ready, so the first hit or weapon power does not make a phone stop.
 */
function showAll(scene: THREE.Object3D) {
  const undo: (() => void)[] = [];
  scene.traverse((object) => {
    const { visible, frustumCulled } = object;
    object.visible = true;
    object.frustumCulled = false;
    const batch = object instanceof THREE.InstancedMesh ? object : null, count = batch?.count ?? 0;
    if (batch) batch.count = Math.max(1, count);
    undo.push(() => {
      object.visible = visible;
      object.frustumCulled = frustumCulled;
      if (batch) batch.count = count;
    });
  });
  return () => undo.forEach((step) => step());
}
/** Evenly spread but irregular fraction for particle i. */
const scatter = (i: number, step: number) => (i * step) % 1;
const wrap = (v: number, size: number) => ((v % size) + size) % size;

function BattleSceneContent({
  sceneStateRef,
  terrainPoints,
  playerHero,
  opponentHero,
  arena,
  outfit,
  onReady,
  onFail,
}: {
  sceneStateRef: MutableRefObject<BattleScene3DState>;
  terrainPoints: number[][];
  playerHero: HeroId;
  opponentHero: HeroId;
  arena: ArenaId;
  outfit: Look;
  onReady: () => void;
  onFail: (message: string) => void;
}) {
  "use no memo";
  const { camera, scene } = useThree();
  /** "wait" until the fighters stand in the scene, then one frame that shows everything. */
  const warm = useRef<"wait" | "shown" | "done">("wait");
  const hideAgain = useRef<(() => void) | null>(null);
  const [chars, setChars] = useState<[LoadedCharacter | null, LoadedCharacter | null]>([null, null]);

  const activeClipsRef = useRef<[string, string]>(["", ""]);
  const motionRefs = useRef<[Motion, Motion]>([{ ...restMotion }, { ...restMotion }]);
  const planeRef = useRef<THREE.Group | null>(null);
  const gameLayerRef = useRef<THREE.Group | null>(null);
  const fighterRefs = useRef<[THREE.Group | null, THREE.Group | null]>([null, null]);
  const modelOffsetsRef = useRef<[THREE.Group | null, THREE.Group | null]>([null, null]);
  const shadowRef = useRef<THREE.InstancedMesh | null>(null);
  const propRefs = useRef<[THREE.Group | null, THREE.Group | null]>([null, null]);
  /** Where each hand last held its object, so the throw leaves the hand without a jump. */
  const heldPos = useRef<[THREE.Vector3, THREE.Vector3]>([new THREE.Vector3(), new THREE.Vector3()]);
  const releaseOffset = useRef(new THREE.Vector3());
  const wasFlying = useRef(false);
  const impactRef = useRef<THREE.Mesh | null>(null);
  const sparkRef = useRef<THREE.InstancedMesh | null>(null);
  const throwColors = useRef(-1);
  const guideRef = useRef<THREE.InstancedMesh | null>(null);
  const trailRef = useRef<THREE.InstancedMesh | null>(null);
  const ghostRef = useRef<THREE.InstancedMesh | null>(null);
  const driftRef = useRef<THREE.InstancedMesh | null>(null);
  const confettiRef = useRef<THREE.InstancedMesh | null>(null);
  const starRefs = useRef<[THREE.InstancedMesh | null, THREE.InstancedMesh | null]>([null, null]);
  const birdRef = useRef<THREE.InstancedMesh | null>(null);
  const puffRef = useRef<THREE.InstancedMesh | null>(null);
  const pocketRefs = useRef<[THREE.InstancedMesh | null, THREE.InstancedMesh | null]>([null, null]);
  const flyerRef = useRef<THREE.Group | null>(null);
  const [landmark, setLandmark] = useState<THREE.Object3D | null>(null);

  const forwardVec = useMemo(() => new THREE.Vector3(), []);
  const gripPoint = useMemo(() => new THREE.Vector3(), []);
  const palm = useMemo(() => new THREE.Vector3(), []);
  const throwColor = useMemo(() => new THREE.Color(), []);
  const animalSpot = useMemo(() => new THREE.Vector3(), []), flyerScale = useMemo(() => new THREE.Vector3(), []);

  const smoothX = useRef(0);
  const smoothY = useRef(0);
  const elapsedRef = useRef(0);
  const callbacksRef = useRef({ onReady, onFail });

  useEffect(() => {
    callbacksRef.current = { onReady, onFail };
  }, [onReady, onFail]);

  const theme = arenaThemes[arena];
  const geos = useMemo(() => ({
    playGeo: buildPlayGround(arena, terrainPoints),
    sceneryGeo: buildArenaScenery(arena),
    shadowGeo: softShadow(),
    starGeo: starShape(),
    birdGeo: birdShape(),
    balloonGeo: balloonShape(),
    pocketGeoA: pocketShape(playerHero),
    pocketGeoB: pocketShape(opponentHero),
  }), [terrainPoints, arena, playerHero, opponentHero]);

  useEffect(() => () => {
    for (const geometry of Object.values(geos)) geometry.dispose();
  }, [geos]);
  // Three on the hill and one on balloons.
  const crowd = useMemo(() => new AnimalCrowd(arena, spectatorSpots.length + 1), [arena]);
  useEffect(() => () => crowd.dispose(), [crowd]);
  const powerShow = useMemo(() => new PowerShow([playerHero, opponentHero]), [playerHero, opponentHero]);
  useEffect(() => () => powerShow.dispose(), [powerShow]);
  const animalScales = useRef(spectatorSpots.map(([, size]) => new THREE.Vector3(size, size, size)));
  const animalTurns = useRef(spectatorSpots.map(() => new THREE.Euler()));

  // Mixed colours inside one batch are set once.
  useEffect(() => {
    const color = new THREE.Color();
    for (const [mesh, list] of [[confettiRef.current, CONFETTI_COLORS], [driftRef.current, theme.drift], [guideRef.current, ["#ffe169", "#fff7dc"]]] as const) {
      if (!mesh) continue;
      for (let i = 0; i < mesh.instanceMatrix.count; i++) mesh.setColorAt(i, color.set(list[i % list.length]));
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }, [theme]);

  useEffect(() => {
    let active = true;
    let fighters: [LoadedCharacter, LoadedCharacter] | null = null;
    let loadedLandmark: THREE.Object3D | null = null;
    const holders = modelOffsetsRef.current;

    // The same fighters as in the menus, already built, so a match does not read and build them again.
    Promise.all([fetchFighter(playerHero), fetchFighter(opponentHero), loadGlbFromModule(landmarkModels[arena])])
      .then(([player, opponent, landmarkGltf]) => {
        if (!active) {
          disposeObjectTree(landmarkGltf.scene);
          return;
        }
        landmarkGltf.scene.traverse((child) => {
          if (!(child instanceof THREE.Mesh)) return;
          const source = child.material as THREE.MeshStandardMaterial;
          if (source.map) source.map.colorSpace = THREE.SRGBColorSpace;
          child.material = new THREE.MeshBasicMaterial({ map: source.map, fog: false });
          source.dispose();
        });
        loadedLandmark = landmarkGltf.scene;
        fighters = [player, opponent];
        dressFighter(player.root, outfit);
        dressFighter(opponent.root, "classic");
        fighters.forEach((fighter, side) => { rest(fighter); holders[side]?.add(fighter.root); });
        activeClipsRef.current = [player.activeClip, opponent.activeClip];

        setLandmark(loadedLandmark);
        warm.current = "wait";
        setChars(fighters);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : String(error);
        callbacksRef.current.onFail(message);
      });

    return () => {
      active = false;
      if (loadedLandmark) disposeObjectTree(loadedLandmark);
      fighters?.forEach((fighter, side) => {
        // Leave them standing for the menus; their graphics memory is freed until they are drawn again.
        rest(fighter);
        if (fighter.root.parent === holders[side]) holders[side]?.remove(fighter.root);
        disposeObjectTree(fighter.root);
      });
    };
  }, [playerHero, opponentHero, arena, outfit]);

  useFrame((_, delta) => {
    if (hideAgain.current) {
      hideAgain.current();
      hideAgain.current = null;
    }
    if (warm.current === "shown") {
      warm.current = "done";
      callbacksRef.current.onReady();
    }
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

    // The animals follow the action, duck under low throws and jump when somebody is hit.
    const cheering = live.winner !== null || (live.impact.active && live.impact.type === "fighter");
    const shadows = shadowRef.current;
    let shadowCount = 0;
    /** A soft shadow on the slope at x; it shrinks as its owner rises. */
    const shade = (x: number, size: number, height: number, depth: number) => {
      const fade = 1 - Math.min(0.72, Math.max(0, height) / 620);
      if (!shadows || shadowCount >= SHADOW_COUNT || x < cam.x - 300 || x > cam.x + cam.width + 300) return;
      spot.position.set(x, -live.groundHeight(x) + 4, depth);
      spot.rotation.set(0, 0, Math.atan2(live.groundHeight(x - 30) - live.groundHeight(x + 30), 60));
      spot.scale.set(size * fade, size * 0.17 * fade, 1);
      spot.updateMatrix();
      shadows.setMatrixAt(shadowCount++, spot.matrix);
    };
    crowd.begin();
    for (let i = 0; i < spectatorSpots.length; i++) {
      const [x, size] = spectatorSpots[i];
      const groundY = -live.groundHeight(x), scale = animalScales.current[i], turn = animalTurns.current[i];
      const watch = live.shot.visible ? live.shot.x : live.impact.active ? live.impact.x : live.bodies[live.turn].x;
      const near = live.shot.visible ? Math.max(0, 1 - Math.hypot(live.shot.x - x, live.shot.y + groundY + 90) / 420) : 0;
      const hop = cheering ? Math.abs(Math.sin(t * 8 + i * 1.3)) : 0;
      const scared = live.impact.active && live.impact.type === "ground" && live.impact.age < 0.5 && Math.abs(live.impact.x - x) < 420 ? Math.sin((live.impact.age / 0.5) * Math.PI) : 0;
      // A throw that lands beside an animal sends it somersaulting.
      const flip = live.impact.active && live.startled === i ? Math.min(1, live.impact.age / 0.75) : 0;
      const leap = flip * (1 - flip) * 4;
      const ease = 1 - Math.exp(-12 * dt);
      const squash = 1 - near * 0.5 + (cheering ? hop * 0.12 : Math.sin(t * 2.6 + i) * 0.02);
      scale.y += (size * squash - scale.y) * ease;
      scale.x = scale.z = size * (1 + (1 - scale.y / size) * 0.45);
      turn.y += (Math.max(-0.6, Math.min(0.6, (watch - x) / 1200)) - turn.y) * ease * 0.6;
      turn.z = flip > 0 && flip < 1 ? flip * Math.PI * 2 : cheering ? Math.sin(t * 8 + i) * 0.14 : Math.sin(t * 1.7 + i * 2) * 0.02;
      // Only animals in the picture are drawn.
      if (x < cam.x - 220 || x > cam.x + cam.width + 220) continue;
      const height = hop * 46 + (flip ? leap * 230 : scared * 60);
      crowd.add(animalSpot.set(x, groundY + 4 + height, -42), turn, scale, t + i * 3.7, Math.max(cheering ? 0.8 : 0, near, scared, flip > 0 && flip < 1 ? 1 : 0));
      shade(x, size * 0.95, height, 13);
    }

    // Petals, leaves and paper drift with the real wind, so its strength can be seen.
    const drift = driftRef.current;
    if (drift) {
      for (let i = 0; i < DRIFT_COUNT; i++) {
        const speed = 0.7 + scatter(i, 0.43) * 0.6;
        const px = wrap(scatter(i, 0.618) * cam.width + t * (18 + live.wind * 70) * speed - cam.x * 0.8, cam.width) + cam.x;
        const py = wrap(scatter(i, 0.77) * cam.height + t * 46 * speed - cam.y * 0.8, cam.height) + cam.y;
        placeInstance(drift, i, px + Math.sin(t * 1.4 + i) * 18, -py, -120, 0.7 + scatter(i, 0.29) * 0.6, t * speed + i, t * 1.6 * speed + i);
      }
      showInstances(drift, DRIFT_COUNT);
    }

    // Now and then one of the animals floats past on balloons.
    const flyer = flyerRef.current;
    if (flyer) {
      const trip = ((t + 14) % 26) / 17;
      flyer.visible = trip < 1;
      const unit = cam.height / 900;
      flyer.scale.setScalar(unit);
      flyer.position.set(cam.x + cam.width * (1.12 - trip * 1.24), -(cam.y + cam.height * 0.4) + Math.sin(t * 1.5) * 16 * unit, -150);
      // Kicks happily, and spins when somebody is hit.
      flyer.rotation.set(0, cheering ? t * 9 : Math.sin(t * 0.9) * 0.5, Math.sin(t * 2.1) * 0.13);
      if (flyer.visible) crowd.add(flyer.position, flyer.rotation, flyerScale.setScalar(52 * unit), t + 20, cheering ? 1 : 0.35);
    }
    crowd.end();

    // Dust from a landing, a knocked-out body and a throw that hits the ground.
    const puffs = puffRef.current;
    let puffCount = 0;
    const dust = (age: number, x: number, size: number, depth = 44) => {
      if (!puffs || age < 0 || age > 0.75) return;
      const ground = -live.groundHeight(x), u = age / 0.75, out = 1 - (1 - u) ** 2;
      for (let i = 0; i < PUFFS_EACH; i++) {
        const way = (i / (PUFFS_EACH - 1)) * 2 - 1;
        placeInstance(puffs, puffCount++, x + way * 150 * size * out, ground + 10 + (1 - way * way) * 46 * size * out, depth, size * (0.5 + scatter(i, 0.37) * 0.6) * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75)));
      }
    };
    const enterAges = live.phase === "intro" ? [introTurnaround - live.introLeft, introTime - live.introLeft] : [99, 99];
    for (const side of [0, 1]) dust(enterAges[side] - dropTime, live.bodies[side].x, 1);
    if (live.winner !== null) {
      const loser = 1 - live.winner;
      dust(live.lastHitAge - THUD_TIME, live.bodies[loser].x - (loser ? -1 : 1) * 130, 1.4, -40);
    } else if (live.impact.active && live.impact.type === "ground") dust(live.impact.age, live.impact.x, 0.7);
    showInstances(puffs, puffCount);

    // Little birds circle a bonked head, and the knocked-out loser.
    const birds = birdRef.current;
    const bonked = live.lastHitSide;
    const knockedOut = live.winner !== null && live.lastHitAge > THUD_TIME + 0.15;
    if (birds && bonked !== null && (knockedOut || (live.winner === null && live.lastHitZone === "head" && !live.dizzy[bonked] && live.lastHitAge < 2.2))) {
      const { x, y } = live.bodies[bonked];
      const cx = knockedOut ? x + (bonked ? 1 : -1) * 215 : x;
      const cy = knockedOut ? -live.groundHeight(cx) + 135 : -y + 372;
      const grow = Math.min(1, (live.lastHitAge - (knockedOut ? THUD_TIME + 0.15 : 0)) * 5);
      for (let i = 0; i < BIRD_COUNT; i++) {
        const a = t * 3.6 + (i / BIRD_COUNT) * Math.PI * 2;
        spot.position.set(cx + Math.cos(a) * 98, cy + Math.sin(a) * 18 + Math.sin(t * 11 + i * 2) * 7, 34 - Math.sin(a) * 70);
        spot.rotation.set(Math.sin(t * 22 + i) * 0.35, a + Math.PI / 2, 0);
        spot.scale.setScalar(1.15 * grow);
        spot.updateMatrix();
        birds.setMatrixAt(i, spot.matrix);
      }
      showInstances(birds, BIRD_COUNT);
    } else showInstances(birds, 0);

    // Confetti rains on the winner once the loser is down.
    const confetti = confettiRef.current;
    const party = live.winner !== null ? live.lastHitAge - 1.3 : 0;
    if (confetti && party > 0 && live.winner !== null) {
      const { x, y } = live.bodies[live.winner];
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        const fall = party * (240 + scatter(i, 0.47) * 200) - scatter(i, 0.83) * 500;
        const px = x + (scatter(i, 0.618) - 0.5) * 1100 + Math.sin(t * 3 + i) * 30;
        placeInstance(confetti, i, px, -y + 760 - (fall > 0 ? wrap(fall, 780) : -400), 60, fall > 0 ? 1 : 0, t * 4 + i, t * 5 + i);
      }
      showInstances(confetti, CONFETTI_COUNT);
    } else showInstances(confetti, 0);

    for (const side of [0, 1] as const) {
      const char = chars[side];
      const group = fighterRefs.current[side];
      const inner = modelOffsetsRef.current[side];
      const prop = propRefs.current[side];
      const body = live.bodies[side];
      const hero = side === 0 ? playerHero : opponentHero, { hold, rest: lie } = propPlace[hero];
      if (!char || !group || !inner || !gameLayer) continue;

      const facing = side === 0 ? 1 : -1;
      const isTurn = live.turn === side;
      const flying = isTurn && live.shot.visible;
      const away = Math.hypot(live.shot.x - body.x, live.shot.y - (body.y - 170));
      const lost = live.winner !== null && live.winner !== side;
      const { motion: target, rate } = motionTarget({
        phase: live.phase,
        isTurn,
        won: live.winner === side,
        lost,
        pull: body.pullActive && body.pullValid ? body.pullStrength : side === 1 && live.phase === "enemy" ? 0.75 : 0,
        aimAngle: body.aimAngle,
        windup: live.windupProgress,
        flightAge: live.flightAge,
        hitAge: live.lastHitSide === side ? live.lastHitAge : 99,
        hitZone: live.lastHitZone,
        missAge: live.lastMissSide === side ? live.lastMissAge : 99,
        dodgedAge: live.lastMissSide === 1 - side ? live.lastMissAge : 99,
        incoming: !isTurn && live.shot.visible ? 1 - Math.min(1, Math.max(0, away - 250) / 700) : 0,
        hp: body.hp,
        speed: Math.abs(body.vx),
        lift: body.lift,
        time: t + side * 1.7,
        hero: side === 0 ? playerHero : opponentHero,
        enterAge: enterAges[side],
        voice: live.voiceSide === side ? live.voice : 0,
      });
      const motion = motionRefs.current[side];
      // Ice holds the funny pose of the hit.
      if (!live.frozen[side] || live.lastHitAge < 0.18) followMotion(motion, target, rate, dt);

      const s = CHARACTER_WORLD_HEIGHT / char.height;
      const tall = 1 + motion.squash, wide = 1 - motion.squash * 0.7;
      group.scale.set(s * wide, s * tall, s * wide);
      // A fallen body rests on its back, so lift its axis by half the body's depth.
      const slope = motion.fall > 0 ? Math.atan2(live.groundHeight(body.x) - live.groundHeight(body.x - facing * 260), 260) : 0;
      group.position.set(body.x, -body.y + 6 + motion.hop + motion.fall * 40, 12 + motion.fall * 26);
      // The camera often shows only one fighter; the other one need not be drawn.
      group.visible = body.x > cam.x - 480 && body.x < cam.x + cam.width + 480;
      group.rotation.set(0, 0, -((body.angle * Math.PI) / 180) + facing * motion.fall * (1.54 - slope));
      inner.position.y = -char.minY;
      inner.rotation.set(0, facing * (Math.PI / 2 - towardCamera + (motion.spin * Math.PI) / 180), 0);

      // The shadow stays on the ground while the body is in the air, and stretches under a fallen one.
      const lying = Math.min(1, Math.max(0, motion.fall));
      shade(body.x - facing * lying * 150, 88 + lying * 95, body.lift + motion.hop, 13);

      const nextClip = pickActionName(char.actions, side, live);
      const currentClip = activeClipsRef.current[side];
      if (nextClip && nextClip !== currentClip) {
        const next = char.actions[nextClip];
        if (next) {
          next.reset().fadeIn(0.22).play();
          char.actions[currentClip]?.fadeOut(0.22);
          activeClipsRef.current[side] = nextClip;
        }
      }
      // Stumble backward on the feet while the knockback slides the body.
      stumble(char.actions.Walk, motion.walk);

      // Nobody sees the bones of a fighter outside the picture. The thrower's hand is always followed.
      const seen = group.visible || isTurn;
      if (seen) {
        char.rig.animate(dt);
        char.face.show(motion);
      }
      group.updateWorldMatrix(true, false);
      gripPoint.set(body.gripX, -body.gripY, 12);
      gameLayer.localToWorld(gripPoint);
      // The arm nearest the camera throws, so the action is never hidden behind the body.
      const throwSide = side === 0 ? "R" : "L";
      const showsImpact = isTurn && live.phase === "impact" && live.impact.type !== "miss";
      // The elder keeps the walking stick in his left hand, unless that is the hand he throws with.
      setVisible(char.staticStick, throwSide === "R" && motion.fall < 0.05);
      const leftArm = throwSide === "L" ? motion.throwWeight : motion.offWeight;
      const inView = carried(motion.carry), carrying = inView > 0 && !body.holdingCup && !flying && !showsImpact && live.winner === null;
      const leaning = throwSide === "R" && leftArm < 0.3 && motion.fall < 0.05;
      if (seen) char.rig.pose(motion, {
        space: gameLayer,
        body: group,
        px: gameLayer.getWorldScale(palm).x,
        facing,
        throwSide,
        grip: gripPoint,
        holding: hero === "rival" && (body.holdingCup || carrying),
        leaning: leaning && !!char.staticStick,
      });

      // Seeing stars while dizzy. A bonked head gets birds instead.
      const stars = starRefs.current[side];
      const seeing = live.dizzy[side];
      if (stars && seeing && motion.fall < 0.4) {
        for (let i = 0; i < STAR_COUNT; i++) {
          const a = t * 4.5 + (i / STAR_COUNT) * Math.PI * 2;
          placeInstance(stars, i, body.x + Math.cos(a) * 74 + facing * motion.lean * 3, -body.y + 338 - motion.crouch + Math.sin(a) * 20, 30 + Math.sin(a) * -34, 1, Math.sin(t * 6 + i) * 0.5);
        }
        showInstances(stars, STAR_COUNT);
      } else showInstances(stars, 0);

      // Whatever was in the pockets flies out, bounces once and shrinks away.
      const pockets = pocketRefs.current[side];
      const spill = live.lastHitSide === side ? live.lastHitAge : 99;
      if (pockets && spill < 1.7) {
        const direction = -facing;
        for (let i = 0; i < POCKET_COUNT; i++) {
          const px = body.x + direction * (scatter(i, 0.618) * 460 - 170) * spill;
          const floor = -live.groundHeight(px) + 14, up = 430 + scatter(i, 0.83) * 380;
          const start = -body.y + 170 - floor;
          const land = (up + Math.sqrt(up * up + 2 * 1500 * start)) / 1500;
          const after = spill - land;
          const py = after < 0 ? start + up * spill - 750 * spill * spill : Math.max(0, 260 * after - 750 * after * after);
          placeInstance(pockets, i, px, floor + py, 40 + scatter(i, 0.41) * 30, Math.min(1, (1.7 - spill) * 4) * 1.15, spill * (4 + scatter(i, 0.7) * 7) * (i % 2 ? 1 : -1), spill * 3);
        }
        showInstances(pockets, POCKET_COUNT);
      } else showInstances(pockets, 0);

      if (prop) {
        const juggling = live.winner === side && live.lastHitAge > JUGGLE_TIME && motion.carry > 0.3;
        const giant = isTurn && live.special === "giant" ? giantScale : 1;
        const boing = isTurn && live.special === "bouncy" ? 1 + 0.45 * Math.exp(-live.bounceAge * 9) : 1;
        prop.scale.setScalar(propSize * giant * boing * (carrying ? inView : 1));
        prop.visible = body.holdingCup || flying || showsImpact || juggling || carrying;
        const held = heldPos.current[side];
        const twirl = (motion.propSpin * Math.PI) / 180;
        if (juggling) {
          char.rig.palmPosition(throwSide, palm);
          prop.position.copy(gameLayer.worldToLocal(palm));
          prop.position.y += hold + motion.propToss;
          prop.rotation.set(0, 0, twirl);
        } else if (carrying) {
          char.rig.palmPosition(throwSide, palm);
          prop.position.copy(gameLayer.worldToLocal(palm));
          prop.position.y += hold + motion.propToss;
          prop.rotation.set(0, 0, facing * twirl);
        } else if (body.holdingCup) {
          char.rig.palmPosition(throwSide, palm);
          held.copy(gameLayer.worldToLocal(palm));
          prop.position.copy(held);
          prop.position.y += hold * giant + motion.propToss;
          prop.rotation.set(0, 0, twirl);
          wasFlying.current = false;
        } else if (flying) {
          if (!wasFlying.current) {
            wasFlying.current = true;
            releaseOffset.current.set(held.x - body.gripX, held.y + body.gripY, held.z - 18);
          }
          const settle = Math.exp(-live.shot.age * 12);
          prop.position.set(live.shot.x, -live.shot.y, 18).addScaledVector(releaseOffset.current, settle);
          shade(live.shot.x, 46 * giant, -live.groundHeight(live.shot.x) + live.shot.y < 0 ? live.groundHeight(live.shot.x) - live.shot.y : 0, 14);
          prop.rotation.set(0, 0, -facing * live.shot.age * 8);
        } else if (showsImpact) {
          const { x, y, vx, age, type } = live.impact;
          if (type === "ground") {
            // Hops along the ground and comes to rest on its side.
            const bx = x + Math.sign(vx) * 70 * Math.min(age, 1);
            const hop = Math.abs(Math.sin(age * 7.5)) * 95 * Math.exp(-age * 2.8);
            prop.position.set(bx, -live.groundHeight(bx) + 30 * giant + hop, 18);
            prop.rotation.set(0, 0, -facing * Math.PI * 1.5 * Math.min(age, 1));
          } else {
            // Bounce off the body and drop to the grass.
            const px = x - Math.sign(vx) * 150 * Math.min(age, 0.9);
            const floor = -live.groundHeight(px) + lie * giant;
            const py = -y + 260 * age - 760 * age * age;
            prop.position.set(px, Math.max(floor, py), 26);
            const spin = facing * 9 * Math.min(age, 0.75);
            prop.rotation.set(0, 0, py > floor ? spin : Math.round(spin / Math.PI) * Math.PI);
          }
        }
      }
    }

    powerShow.update(live, propRefs.current, t, dt);
    showInstances(shadows, shadowCount);

    // The previous throw stays as a faint path while the player lines up the next one.
    const ghost = live.phase === "aim" && live.lastPath.length > 1 ? live.lastPath : null;
    if (ghostRef.current && ghost) for (let i = 0; i < GHOST_DOT_COUNT; i++) {
      const pt = ghost[Math.round((i / (GHOST_DOT_COUNT - 1)) * (ghost.length - 1))];
      placeInstance(ghostRef.current, i, pt[0], -pt[1], 13, 1);
    }
    showInstances(ghostRef.current, ghost ? GHOST_DOT_COUNT : 0);

    // Bright golden aim guide; the dots run along the arc so its direction is clear.
    const guide = live.guide;
    if (guideRef.current && guide.length > 1) for (let i = 0; i < GUIDE_DOT_COUNT; i++) {
      const at = ((i + (t * 2.4) % 1) / GUIDE_DOT_COUNT) * (guide.length - 1);
      const from = guide[Math.floor(at)], to = guide[Math.min(guide.length - 1, Math.floor(at) + 1)], u = at % 1;
      placeInstance(guideRef.current, i, from[0] + (to[0] - from[0]) * u, -(from[1] + (to[1] - from[1]) * u), 16, 1.05 - (i / GUIDE_DOT_COUNT) * 0.45);
    }
    showInstances(guideRef.current, guide.length > 1 ? GUIDE_DOT_COUNT : 0);

    // Trail, ring and sparks wear the colours of whoever threw.
    const thrower = live.turn === 0 ? playerHero : opponentHero;
    if (throwColors.current !== live.turn && trailRef.current && sparkRef.current) {
      throwColors.current = live.turn;
      for (const mesh of [trailRef.current, sparkRef.current]) {
        for (let i = 0; i < mesh.instanceMatrix.count; i++) mesh.setColorAt(i, throwColor.set(THROW_COLORS[thrower][i % 2]));
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
    const trail = live.shot.visible ? live.trail : [];
    if (trailRef.current) for (let i = 0; i < TRAIL_DOT_COUNT && trail.length; i++) {
      const pt = trail[Math.floor((i / TRAIL_DOT_COUNT) * trail.length)], u = i / TRAIL_DOT_COUNT;
      // The chai swirls and the present glitters.
      const curl = thrower === "chai" ? Math.sin(i * 1.1 - t * 22) * 15 : thrower === "santa" ? (scatter(i + Math.floor(t * 12), 0.618) - 0.5) * 48 : 0;
      placeInstance(trailRef.current, i, pt[0], -pt[1] + curl, 15, (thrower === "rival" ? 0.95 : 1.15) * (0.35 + u * 0.95) * (live.special === "giant" ? 1.5 : 1));
    }
    showInstances(trailRef.current, trail.length ? TRAIL_DOT_COUNT : 0);

    // A ring that opens quickly and stars that fly off and fall.
    const impact = impactRef.current, sparks = sparkRef.current, age = live.impact.age;
    const landed = live.impact.active && live.impact.type === "fighter";
    if (impact) {
      impact.visible = live.impact.active && age < 0.45;
      if (impact.visible) {
        const out = 1 - (1 - age / 0.45) ** 3;
        impact.position.set(live.impact.x, -live.impact.y, 22);
        impact.scale.setScalar((landed ? 0.5 : 0.3) + out * (landed ? 2.3 : 1.1));
        const mat = impact.material as THREE.MeshBasicMaterial;
        mat.color.set(THROW_COLORS[thrower][0]);
        mat.opacity = 0.95 * (1 - age / 0.45);
      }
    }
    if (sparks && live.impact.active && age < 0.6) {
      const count = landed ? SPARK_COUNT : SPARK_COUNT / 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + 0.3, reach = (landed ? 470 : 260) * (0.7 + scatter(i, 0.618) * 0.6) * (1 - Math.exp(-age * 4.5)) * 0.6;
        placeInstance(sparks, i, live.impact.x + Math.cos(a) * reach, -live.impact.y + Math.sin(a) * reach - age * age * 420, 23, 1.25 * (1 - age / 0.6), a + age * 9);
      }
      showInstances(sparks, count);
    } else showInstances(sparks, 0);

    if (warm.current === "wait" && chars[0] && chars[1]) {
      warm.current = "shown";
      hideAgain.current = showAll(scene);
    }
  });

  return (
    <>
      <color attach="background" args={[theme.sky]} />
      <hemisphereLight args={["#ffffff", theme.shade, 1.9]} />
      <directionalLight position={[26, 34, 28]} intensity={1.5} color={theme.sun} />

      {landmark ? (
        <group position={[0, 0, landmarkDepth]}>
          <primitive object={landmark} />
        </group>
      ) : null}
      <mesh geometry={geos.sceneryGeo}>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>

      <group ref={planeRef}>
        <group ref={gameLayerRef}>
          <mesh geometry={geos.playGeo}>
            {/* Unlit: the colours are already shaded to match the painting. */}
            <meshBasicMaterial vertexColors side={THREE.DoubleSide} />
          </mesh>
          <primitive object={crowd.group} dispose={null} />
          <primitive object={powerShow.group} dispose={null} />
          <instancedMesh ref={shadowRef} args={[geos.shadowGeo, undefined, SHADOW_COUNT]} frustumCulled={false}>
            <meshBasicMaterial vertexColors transparent depthWrite={false} />
          </instancedMesh>

          {/* The fighters themselves are placed here when they are ready. */}
          {([0, 1] as const).map((side) => (
            <group key={side} ref={(node) => { fighterRefs.current[side] = node; if (node) skipWhenHidden(node); }}>
              <group ref={(node) => { modelOffsetsRef.current[side] = node; }} />
            </group>
          ))}

          <group ref={flyerRef} visible={false}>
            <mesh geometry={geos.balloonGeo} material={painted} position={[0, 52, 0]} />
          </group>
          <instancedMesh ref={birdRef} args={[geos.birdGeo, paintedBatch, BIRD_COUNT]} frustumCulled={false} />
          <instancedMesh ref={puffRef} args={[undefined, undefined, PUFF_COUNT]} frustumCulled={false}>
            <sphereGeometry args={[30, 9, 7]} />
            <meshBasicMaterial color="#fff1d6" transparent opacity={0.72} depthWrite={false} />
          </instancedMesh>
          {([0, 1] as const).map((side) => (
            <instancedMesh key={`pocket-${side}`} ref={(node) => { pocketRefs.current[side] = node; }} args={[side ? geos.pocketGeoB : geos.pocketGeoA, paintedBatch, POCKET_COUNT]} frustumCulled={false} />
          ))}

          {/* One object per fighter: in the hand, in flight, then resting where it landed. */}
          {([0, 1] as const).map((side) => (
            <group key={`prop-${side}`} ref={(node) => { propRefs.current[side] = node; }} visible={false}>
              {chars[side] ? <PropMesh prop={chars[side].prop} /> : null}
            </group>
          ))}

          <instancedMesh ref={ghostRef} args={[undefined, undefined, GHOST_DOT_COUNT]} frustumCulled={false}>
            <sphereGeometry args={[6, 6, 5]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.4} depthWrite={false} />
          </instancedMesh>
          <instancedMesh ref={guideRef} args={[undefined, undefined, GUIDE_DOT_COUNT]} frustumCulled={false}>
            <sphereGeometry args={[12, 8, 6]} />
            <meshBasicMaterial />
          </instancedMesh>
          <instancedMesh ref={trailRef} args={[undefined, undefined, TRAIL_DOT_COUNT]} frustumCulled={false}>
            <sphereGeometry args={[9, 6, 5]} />
            <meshBasicMaterial transparent opacity={0.85} depthWrite={false} />
          </instancedMesh>
          <instancedMesh ref={driftRef} args={[undefined, undefined, DRIFT_COUNT]} frustumCulled={false}>
            <circleGeometry args={[9, 5]} />
            <meshBasicMaterial side={THREE.DoubleSide} />
          </instancedMesh>
          <instancedMesh ref={confettiRef} args={[undefined, undefined, CONFETTI_COUNT]} frustumCulled={false}>
            <planeGeometry args={[18, 11]} />
            <meshBasicMaterial side={THREE.DoubleSide} />
          </instancedMesh>
          {([0, 1] as const).map((side) => (
            <instancedMesh key={`stars-${side}`} ref={(node) => { starRefs.current[side] = node; }} args={[geos.starGeo, undefined, STAR_COUNT]} frustumCulled={false}>
              <meshBasicMaterial color="#ffe14d" side={THREE.DoubleSide} />
            </instancedMesh>
          ))}

          {/* 3D Impact ring + hit sparks */}
          <mesh ref={impactRef} visible={false}>
            <ringGeometry args={[40, 56, 28]} />
            <meshBasicMaterial color="#ffdc8a" transparent opacity={0.9} side={THREE.DoubleSide} />
          </mesh>
          <instancedMesh ref={sparkRef} args={[geos.starGeo, undefined, SPARK_COUNT]} frustumCulled={false}>
            <meshBasicMaterial side={THREE.DoubleSide} />
          </instancedMesh>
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
  arena,
  outfit,
  fallbackSource,
  still,
  onLoad,
  onError,
}: {
  sceneStateRef: MutableRefObject<BattleScene3DState>;
  terrainPoints: number[][];
  playerHero: HeroId;
  opponentHero: HeroId;
  arena: ArenaId;
  outfit: Look;
  fallbackSource: number;
  /** Paused: the last picture stays and nothing is drawn. */
  still: boolean;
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

  if (fallback) return <BattleSceneFallback sceneStateRef={sceneStateRef} terrainPoints={terrainPoints} playerHero={playerHero} opponentHero={opponentHero} source={fallbackSource} onLoad={onLoad} />;

  return (
    <View pointerEvents="none" style={styles.root}>
      <CanvasErrorBoundary
        onError={handleFail}
        fallback={null}
      >
        <GameCanvas
          still={still}
          camera={{ position: [BASE_CAM_X, BASE_CAM_Y, BASE_CAM_Z], fov: CAM_FOV, near: 0.5, far: 180 }}
          gl={{ antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false }}
        >
          <BattleSceneContent
            sceneStateRef={sceneStateRef}
            terrainPoints={terrainPoints}
            playerHero={playerHero}
            opponentHero={opponentHero}
            arena={arena}
            outfit={outfit}
            onReady={onLoad}
            onFail={handleFail}
          />
        </GameCanvas>
      </CanvasErrorBoundary>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: "#8d74f5" },
});
