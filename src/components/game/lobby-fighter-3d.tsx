/* eslint-disable react/no-unknown-property */
import { useFrame, useThree } from "@react-three/fiber";
import { Component, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { View } from "react-native";
import * as THREE from "three";
import { heroes, type HeroId } from "@/game/podium/catalog";
import { enterTime, followMotion, motionTarget, restMotion, strollGap, strollTime, towardCamera } from "@/game/podium/fighter-motion";
import { mouthAt } from "@/game/podium/voice-mouths";
import type { VoiceName } from "@/game/podium/voice-files";
import type { Look } from "@/game/podium/profile-data";
import { dressFighter, propPlace, propSize, skipWhenHidden, type LoadedCharacter } from "./fighter-model";
import { PropMesh, carried } from "./hero-prop";
import { GameCanvas, canvasShrink } from "./game-canvas";
import { fetchFighter, readyFighter, restFighters } from "./fighter-wardrobe";

const fighterHeight = 315;
/** Turned part of the way from the side view of a match toward the player. */
const towardPlayer = -0.69;
const danceTime = 2.6;

export type LobbyFighterControl = {
  /** Seconds since the last tap, or a large number. */
  danceAge: number;
  /** Extra turn from swiping, in radians, and its speed. */
  turn: number;
  speed: number;
  held: boolean;
  /** The line being spoken, and for how long. */
  voice: VoiceName | null;
  voiceAge: number;
};

/** How long the previous fighter takes to spin away. */
const leaveTime = 0.24;
/** Frames drawn at almost no size, which send the model to the graphics chip before it is needed. */
const warmFrames = 2;

function Fighter({ hero, character, active, outfit, launched, height, floor, controlRef, onReady }: {
  hero: HeroId; character: LoadedCharacter; active: boolean; outfit: Look; launched: boolean; height: number; floor: number;
  controlRef: MutableRefObject<LobbyFighterControl>; onReady: (hero: HeroId) => void;
}) {
  "use no memo";
  const place = useRef<THREE.Group>(null), space = useRef<THREE.Group>(null), body = useRef<THREE.Group>(null), inner = useRef<THREE.Group>(null);
  const motion = useRef({ ...restMotion });
  // The fighter who is already there when the screen opens just stands; later ones drop in.
  const strolls = hero === "modi";
  const time = useRef(strolls ? strollTime : enterTime);
  const left = useRef(leaveTime);
  const frames = useRef(0);
  const grip = useMemo(() => new THREE.Vector3(), []);
  const palm = useMemo(() => new THREE.Vector3(), []);
  const prop = useRef<THREE.Group>(null);

  useEffect(() => { if (place.current) skipWhenHidden(place.current); }, []);
  useEffect(() => {
    const holder = inner.current;
    holder?.add(character.root);
    return () => { if (character.root.parent === holder) holder?.remove(character.root); };
  }, [character]);
  // Whoever leaves keeps their clothes on.
  useEffect(() => { if (active) dressFighter(character.root, outfit); }, [character, active, outfit]);
  const before = useRef({ active, launched });
  useEffect(() => {
    const old = before.current;
    before.current = { active, launched };
    if (active && (!old.active || (launched && !old.launched))) { time.current = 0; motion.current = { ...restMotion }; }
    if (!active && old.active) left.current = 0;
  }, [active, launched]);

  useFrame((_, delta) => {
    if (!place.current || !space.current || !body.current || !inner.current) return;
    const dt = Math.min(0.05, delta), c = controlRef.current, scale = height / fighterHeight;
    const warming = frames.current < warmFrames;
    if (warming && ++frames.current === warmFrames) onReady(hero);
    if (!active) {
      left.current += dt;
      const gone = Math.min(1, left.current / leaveTime);
      place.current.visible = warming || gone < 1;
      place.current.scale.setScalar(gone < 1 ? scale * (1 - gone * gone) : 0.0001);
      if (gone < 1) { space.current.rotation.y += dt * 22; place.current.position.y = floor + Math.sin(gone * Math.PI * 0.5) * height * 0.3; }
      return;
    }
    place.current.visible = true;
    place.current.scale.setScalar(scale);
    place.current.position.y = floor;
    time.current += dt;
    c.danceAge += dt;
    c.voiceAge += dt;
    if (!c.held) {
      // A flick keeps spinning for a moment, then the fighter turns back to the player.
      c.turn += c.speed * dt;
      c.speed *= Math.exp(-2.2 * dt);
      if (Math.abs(c.speed) < 0.6) c.turn -= Math.atan2(Math.sin(c.turn), Math.cos(c.turn)) * (1 - Math.exp(-3 * dt));
    }
    const t = time.current, dancing = c.danceAge < danceTime;
    const { motion: target, rate } = motionTarget({
      phase: dancing ? "ended" : t < enterTime ? "intro" : "aim",
      isTurn: false, won: dancing, lost: false, pull: 0, aimAngle: 44, windup: 0, flightAge: 99, hitAge: 99, hitZone: "body",
      missAge: 99, dodgedAge: 99, incoming: 0, hp: 100, speed: 0, lift: 0,
      // Start just before an idle joke, so there is soon something to see.
      time: dancing ? c.danceAge : t + (strolls ? 6 - strollTime : 3.4), hero, enterAge: t, strolls: strolls && !dancing, voice: mouthAt(c.voice, c.voiceAge),
    });
    const m = motion.current;
    followMotion(m, target, rate, dt);
    const s = fighterHeight / character.height;
    const gap = strolls && !dancing ? strollGap(t) : 0;
    // Walks in from the left with his nose in that direction, then turns to the player.
    place.current.position.x = -gap * height * 0.75;
    space.current.rotation.y = towardPlayer * (1 - Math.min(1, gap * 4)) + c.turn;
    // Lower jumps than in a match, so the head stays on the screen.
    body.current.position.y = dancing ? m.hop * 0.5 : m.hop;
    body.current.scale.set(s * (1 - m.squash * 0.7), s * (1 + m.squash), s * (1 - m.squash * 0.7));
    inner.current.position.y = -character.minY;
    inner.current.rotation.y = Math.PI / 2 - towardCamera + (m.spin * Math.PI) / 180;
    const leaning = m.offWeight < 0.3 && m.throwWeight < 0.3;
    character.face.show(m);
    character.rig.animate(dt);
    space.current.updateWorldMatrix(true, false);
    character.rig.pose(m, { space: space.current, body: body.current, px: scale, facing: 1, throwSide: "R", grip, holding: hero === "rival" && m.carry > 0.5, leaning: leaning && !!character.staticStick });
    if (prop.current) {
      // The object is in the menus too.
      const shown = carried(m.carry);
      prop.current.visible = shown > 0;
      if (prop.current.visible) {
        character.rig.palmPosition("R", palm);
        prop.current.position.copy(space.current.worldToLocal(palm));
        prop.current.position.y += propPlace[hero].hold + m.propToss * (dancing ? 0.6 : 1);
        prop.current.rotation.z = (m.propSpin * Math.PI) / 180;
        prop.current.scale.setScalar(propSize * shown);
      }
    }
  });

  return <group ref={place} scale={0.0001}><group ref={space}><group ref={body}><group ref={inner} /></group><group ref={prop} visible={false}><PropMesh prop={character.prop} /></group></group></group>;
}

// Spread like the seeds of a sunflower, so the cloud has no hole.
const puffs = Array.from({ length: 16 }, (_, i) => ({ angle: i * 2.4, reach: Math.sqrt((i + 0.5) / 16), paint: ["#fffaf0", "#fff0cf", "#ffe3ee"][i % 3] }));

/** A cartoon cloud that hides the change of fighter. */
function Puff({ hero, height, floor }: { hero: HeroId; height: number; floor: number }) {
  "use no memo";
  const cloud = useRef<THREE.Group>(null);
  const age = useRef(9);
  const previous = useRef(hero);
  useEffect(() => {
    if (previous.current !== hero) age.current = 0;
    previous.current = hero;
  }, [hero]);
  useFrame((_, delta) => {
    if (!cloud.current) return;
    age.current += Math.min(0.05, delta);
    const t = age.current / 0.42;
    cloud.current.visible = t < 1;
    if (t >= 1) return;
    const out = 1 - (1 - t) ** 3;
    cloud.current.children.forEach((ball, i) => {
      const { angle, reach } = puffs[i];
      ball.position.set(Math.cos(angle) * out * reach * height * 0.27, Math.sin(angle) * out * reach * height * 0.4 + t * height * 0.06, 120 + i);
      ball.scale.setScalar(height * (0.15 - reach * 0.05) * Math.sin(Math.PI * Math.min(1, t * 0.75 + 0.25)));
    });
  });
  return <group ref={cloud} position={[0, floor + height * 0.45, 0]} visible={false}>
    {puffs.map(({ angle, paint }) => <mesh key={angle}><sphereGeometry args={[1, 14, 10]} /><meshBasicMaterial color={paint} /></mesh>)}
  </group>;
}

/** Every fighter stands ready on the stage; only the chosen one is visible. */
function Cast({ hero, onFail, ...rest }: {
  hero: HeroId; outfit: Look; launched: boolean; height: number; floor: number;
  controlRef: MutableRefObject<LobbyFighterControl>; onReady: (hero: HeroId) => void; onFail: () => void;
}) {
  "use no memo";
  const [cast, setCast] = useState<HeroId[]>(() => (readyFighter(hero) ? [hero] : []));
  const three = useThree((state) => state.get);
  const prepared = useRef(new Set<HeroId>([hero]));
  const wanted = useRef({ hero, onFail });
  useEffect(() => { wanted.current = { hero, onFail }; }, [hero, onFail]);
  useEffect(() => {
    let active = true;
    const join = (id: HeroId) => { if (active) setCast((now) => (now.includes(id) ? now : [...now, id])); };
    fetchFighter(hero).then(() => join(hero), () => { if (active) wanted.current.onFail(); });
    return () => { active = false; };
  }, [hero]);
  const { launched } = rest;
  useEffect(() => restFighters, []);
  useEffect(() => {
    if (!launched) return;
    let active = true;
    // The others follow one by one, so no single frame has to do all the work.
    void (async () => {
      for (const { id } of heroes) {
        await fetchFighter(id).catch(() => {});
        if (!active) return;
        const fighter = readyFighter(id);
        if (fighter && !prepared.current.has(id)) {
          prepared.current.add(id);
          // The graphics chip prepares its programs on the side. Drawing right away would wait for them and freeze the screen.
          const { gl, camera, scene } = three();
          gl.compile(fighter.root, camera, scene);
          gl.compile(new THREE.Mesh(fighter.prop.geometry, fighter.prop.material), camera, scene);
        }
        await new Promise((next) => setTimeout(next, 700));
        if (!active) return;
        if (fighter) setCast((now) => (now.includes(id) ? now : [...now, id]));
      }
    })();
    return () => { active = false; };
  }, [launched, three]);
  return <>
    <hemisphereLight args={["#ffffff", "#b79ad0", 2]} />
    <directionalLight position={[120, 260, 300]} intensity={1.5} color="#fff3d8" />
    {cast.map((id) => <Fighter key={id} {...rest} hero={id} character={readyFighter(id)!} active={id === hero} />)}
    <Puff hero={hero} height={rest.height} floor={rest.floor} />
  </>;
}

class Guard extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** The chosen fighter, alive on a menu screen. `floor` is the distance of the feet from the bottom edge. */
export function LobbyFighter3D({ width, height, fighter, floor, ...rest }: {
  width: number; height: number; fighter: number; floor: number; hero: HeroId; outfit: Look; launched: boolean;
  controlRef: MutableRefObject<LobbyFighterControl>; onReady: (hero: HeroId) => void; onFail: () => void;
}) {
  return (
    <View pointerEvents="none" style={{ width, height }}>
      <Guard onError={rest.onFail}>
        <GameCanvas orthographic camera={{ position: [0, 0, 600], near: 1, far: 1600, zoom: canvasShrink }}
          gl={{ antialias: true, alpha: true }}>
          <Cast {...rest} height={fighter} floor={floor - height / 2} />
        </GameCanvas>
      </Guard>
    </View>
  );
}
