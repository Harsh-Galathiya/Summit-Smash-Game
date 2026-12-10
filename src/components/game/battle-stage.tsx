import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { memo, useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { Image } from "@/components/game/game-image";
import { StyleSheet, Vibration, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { type Battle, impactFeedbackDuration } from "@/game/podium/battle";
import { arenas, type HeroId } from "@/game/podium/catalog";
import { battleBackdrops, battleCup, battleFighters, battleTerrain, battleFootAnchors } from "@/game/podium/battle-art";
import { terrainRules, type Camera } from "@/game/podium/rules";
import type { Profile } from "@/game/podium/profile";
import { PodiumText as Text } from "./podium-text";
import { GamePopup, PopupAction, PopupActionRow, popupRowAction } from "./game-popup";
import { SkinSurface } from "./skin-surface";
import { allBattleArtwork, artworkLoadReducer, initialArtworkLoad } from '@/game/podium/artwork-loading';

const guideDots = Array.from({ length: 26 }, (_, i) => i);
const trailSegments = Array.from({ length: 17 }, (_, i) => i);
type Frame = {
  camera: Camera; scale: number; shake: number;
  bodies: { x: number; y: number; angle: number }[];
  shot: { x: number; y: number; rotation: number; visible: boolean };
};
type Effects = { trail: number[][]; x: number; y: number; radius: number; impact: boolean };
const emptyEffects: Effects = { trail: [], x: 0, y: 0, radius: 0, impact: false };
const emptyPull = { x: 0, y: 0, dx: 0, dy: 0, active: false };
const moved = (a: number, b: number) => Math.abs(a - b) >= .01;
const initialFrame = (battle: Battle): Frame => ({ camera: battle.camera.snapshot(16 / 9), scale: 1, shake: 0, bodies: battle.bodies.map((b, i) => ({ x: b.x, y: battle.feet(i), angle: b.angle })), shot: { x: 0, y: 0, rotation: 0, visible: false } });
const screenPoints = (points: number[][], camera: Camera, scale: number, shake = 0) => points.map(([x, y]) => [(x - camera.x) * scale + shake, (y - camera.y) * scale]);

// Only cached images move with the camera. No animated SVG viewBox, texture pattern,
// vector fighter or world-sized bitmap is rebuilt during a frame.
export const BattleStage = memo(function BattleStage({ battle, profile, running, onState, onRetry, onLeave }: {
  battle: Battle; profile: Profile; running: boolean; onState: () => void; onRetry: () => void; onLeave: () => void;
}) {
  "use no memo";
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [artwork, dispatchArtwork] = useReducer(artworkLoadReducer, initialArtworkLoad);
  const ready = artwork.loaded === allBattleArtwork && size.width > 0 && size.height > 0;
  useEffect(() => {
    if (ready || artwork.issue) return;
    const timeout = setTimeout(() => dispatchArtwork({type:'timeout'}), 10_000);
    return () => clearTimeout(timeout);
  }, [ready, artwork.issue]);
  const aspect = size.width / Math.max(1, size.height);
  const frame = useSharedValue(initialFrame(battle));
  const effects = useSharedValue<Effects>(emptyEffects);
  const guide = useSharedValue<number[][]>([]);
  const sling = useMemo(() => new terrainRules.SlingAim(), []);
  const arena = arenas.find(a => a.id === profile.arena)!;
  const opponent: HeroId = profile.hero === "chai" ? "rival" : "chai";
  const pull = useSharedValue(emptyPull);
  const aiming = useSharedValue(false);
  const lastAimUpdate = useSharedValue(0);
  const beginAim = useCallback((x: number, y: number) => {
    if (battle.canAim()) sling.begin(x, y, size.height);
  }, [battle, sling, size.height]);
  const moveAim = useCallback((x: number, y: number) => {
    const aim = sling.move(x, y);
    if (aim.valid) battle.aim(aim.angle, aim.power);
  }, [battle, sling]);
  const endAim = useCallback((x: number, y: number, canceled: boolean) => {
    if (canceled) {
      sling.cancel();
      return;
    }
    const aim = sling.release(x, y);
    if (aim.valid) battle.fire(aim.angle, aim.power);
  }, [battle, sling]);
  const radius = Math.min(180, Math.max(110, size.height * .4));
  const gesture = usePanGesture({
    enabled: ready && running,
    minDistance: 0,
    maxPointers: 1,
    onBegin: ({ x, y }) => {
      "worklet";
      if (!aiming.value) return;
      pull.value = { x, y, dx: 0, dy: 0, active: true };
      lastAimUpdate.value = 0;
      scheduleOnRN(beginAim, x, y);
    },
    onUpdate: ({ translationX, translationY }) => {
      "worklet";
      const start = pull.value;
      if (!start.active || !aiming.value) return;
      const scale = Math.min(1, radius / Math.max(1, Math.hypot(translationX, translationY)));
      pull.value = { ...start, dx: translationX * scale, dy: translationY * scale };
      // The pull indicator follows every event. The forecast only needs ~30 updates/sec.
      const now = Date.now();
      if (now - lastAimUpdate.value >= 32) {
        lastAimUpdate.value = now;
        scheduleOnRN(moveAim, start.x + translationX, start.y + translationY);
      }
    },
    onFinalize: ({ x, y, canceled }) => {
      "worklet";
      const start = pull.value;
      pull.value = emptyPull;
      if (start.active) scheduleOnRN(endAim, x, y, canceled || !aiming.value);
    },
  });
  const markLoaded = (bit: number) => dispatchArtwork({type:'loaded',bit});
  const failAsset = (asset: string) => (message: string) => {
    if (__DEV__) console.warn(`Battle asset failed (${asset}): ${message}`);
    dispatchArtwork({type:'failed'});
  };

  useEffect(() => {
    if (!running || !ready) {
      sling.cancel(); guide.set([]); effects.set(emptyEffects); aiming.set(false); pull.set(emptyPull);
      return;
    }
    battle.prepareViewport(aspect);
    let canAim = false;
    let request = 0, previous = 0, nextFrame = 0, active = true, impactVersion = battle.impactVersion;
    let semanticKey = "", aimHud = "", lastHud = -Infinity, aimKey = "", lastGuide = -Infinity;
    let lastFrame: Frame | undefined;
    let hadEffects = false;
    const tick = (now: number) => {
      if (!active) return;
      // High refresh Android displays otherwise schedule twice the native work.
      // Keep a 60 Hz visual budget; physics still advances at its fixed 120 Hz step.
      if (now + 1 < nextFrame) { request = requestAnimationFrame(tick); return; }
      nextFrame = Math.max(nextFrame + 1000 / 60, now + 1000 / 120);
      const dt = previous ? (now - previous) / 1000 : 0;
      previous = now;
      const camera = battle.step(dt, aspect, !!sling.start);
      const nextCanAim = battle.canAim();
      if (nextCanAim !== canAim) {
        aiming.set(nextCanAim);
        if (!nextCanAim) {
          sling.cancel();
          pull.set(emptyPull);
        }
        canAim = nextCanAim;
      }
      const scale = size.width / camera.width;
      const impact = battle.phase === "impact";
      const impactAge = impactFeedbackDuration - battle.feedbackTime;
      const impactShake = profile.shake && impact && impactAge < 0.3 ? Math.sin(now / 22) * 3 : 0;
      const shake = Math.max(-Math.max(0, 3600 - camera.x - camera.width) * scale, Math.min(camera.x * scale, impactShake));
      if (impactVersion !== battle.impactVersion) {
        impactVersion = battle.impactVersion;
        if (profile.vibration && battle.feedback.includes("HIT")) Vibration.vibrate(35);
      }
      const nextAimKey = sling.start && sling.value.valid && battle.canAim() ? `${battle.angle}/${battle.power}/${battle.wind}/${camera.x.toFixed(1)}/${camera.y.toFixed(1)}/${camera.height.toFixed(1)}` : "";
      if (!nextAimKey && aimKey) { guide.set([]); aimKey = ""; }
      else if (nextAimKey !== aimKey && now - lastGuide >= 33) {
        guide.set(screenPoints(battle.guide(), camera, scale)); aimKey = nextAimKey; lastGuide = now;
      }
      const bodies = battle.bodies.map((body, i) => ({ x: body.x, y: battle.feet(i) + (battle.phase === "windup" && battle.turn === i ? Math.sin(battle.clock * 12) * 5 : 0), angle: body.angle }));
      const shot = { x: battle.shot?.x ?? 0, y: battle.shot?.y ?? 0, rotation: (battle.shot?.age ?? 0) * 400, visible: !!battle.shot };
      const prior = lastFrame;
      if (!prior || moved(camera.x, prior.camera.x) || moved(camera.y, prior.camera.y) ||
        moved(camera.height, prior.camera.height) || moved(shake, prior.shake) ||
        shot.visible !== prior.shot.visible || moved(shot.x, prior.shot.x) ||
        moved(shot.y, prior.shot.y) || moved(shot.rotation, prior.shot.rotation) ||
        bodies.some((b, i) => moved(b.x, prior.bodies[i].x) || moved(b.y, prior.bodies[i].y) || moved(b.angle, prior.bodies[i].angle))) {
        lastFrame = { camera, scale, shake, bodies, shot };
        frame.set(lastFrame);
      }
      if (battle.shot || impact) {
        effects.set({
          trail: battle.shot ? screenPoints(battle.trail, camera, scale, shake) : [],
          x: ((battle.impact?.x ?? 0) - camera.x) * scale + shake,
          y: ((battle.impact?.y ?? 0) - camera.y) * scale,
          radius: (impactAge + 0.2) * 85 * scale,
          impact,
        });
        hadEffects = true;
      } else if (hadEffects) {
        effects.set(emptyEffects);
        hadEffects = false;
      }
      const semantic = [battle.phase, battle.turn, battle.turnNumber, ...battle.hp, battle.wind, battle.feedbackTime > 0 ? battle.feedback : ""].join("|");
      const aim = `${battle.angle}/${battle.power}`;
      if (semantic !== semanticKey || (aim !== aimHud && now - lastHud >= 80)) {
        semanticKey = semantic; aimHud = aim; lastHud = now; onState();
      }
      if (battle.phase !== "ended") request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => { active = false; cancelAnimationFrame(request); sling.cancel(); };
  }, [battle, running, ready, aspect, size.width, profile.shake, profile.vibration, sling, frame, effects, guide, aiming, pull, onState]);

  const worldStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -frame.value.camera.x * frame.value.scale + frame.value.shake }, { translateY: -frame.value.camera.y * frame.value.scale }, { scale: frame.value.scale }] }));
  const sceneryStyle = useAnimatedStyle(() => {
    const { camera, shake } = frame.value;
    const center = (camera.x + camera.width / 2) / 3600 - 0.5;
    // Overscan keeps the edges off screen while distant scenery drifts with the camera.
    return { transform: [
      { translateX: -center * size.width * 0.12 + shake * 0.18 },
      { translateY: Math.max(-0.06, Math.min(0.06, (80 - camera.y) / 7000)) * size.height },
    ] };
  });
  return <GestureDetector gesture={gesture}><View style={{ flex: 1, overflow: "hidden", backgroundColor: arena.sky }} onLayout={e => {
    const { width, height } = e.nativeEvent.layout;
    battle.prepareViewport(width / Math.max(1, height));
    const camera = battle.camera.snapshot(width / Math.max(1, height));
    frame.set({ ...initialFrame(battle), camera, scale: width / camera.width });
    setSize(old => old.width === width && old.height === height ? old : { width, height });
  }}>
    <Animated.View pointerEvents="none" style={[s.scenery, sceneryStyle]}>
      <Image source={battleBackdrops[arena.id]} loading="eager" accessible={false} resizeMode="cover" fadeDuration={0}
        onLoad={() => markLoaded(1)} onError={failAsset(`backdrop/${arena.id}`)} style={s.sceneryImage} />
    </Animated.View>
    <Animated.View pointerEvents="none" collapsable={false} style={[s.world, worldStyle, !ready && { opacity: 0 }]}>
      <Image source={battleTerrain[profile.arena]} loading="eager" resizeMode="stretch" fadeDuration={0} onLoad={() => markLoaded(2)} onError={failAsset(`terrain/${arena.id}`)} style={s.terrain} />
      <Actor frame={frame} side={0} hero={profile.hero} onLoad={() => markLoaded(4)} onError={failAsset(`fighter/${profile.hero}`)} />
      <Actor frame={frame} side={1} hero={opponent} onLoad={() => markLoaded(8)} onError={failAsset(`fighter/${opponent}`)} />
      <Cup frame={frame} onLoad={() => markLoaded(16)} onError={failAsset("projectile/cup")} />
    </Animated.View>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {trailSegments.map(index => <TrailSegment key={index} effects={effects} index={index} />)}
      {guideDots.map(index => <GuideDot key={index} points={guide} index={index} />)}
      <NativeEffects effects={effects} pull={pull} />
    </View>
    {!ready ? <View pointerEvents={artwork.issue ? "auto" : "none"} style={s.loading}>
      {artwork.issue ? (
        <GamePopup
          title={artwork.issue === 'failed' ? "Loading failed" : "Slow connection"}
          maxWidth={400}
          actions={
            <PopupActionRow>
              <PopupAction secondary icon="home" style={popupRowAction} onPress={onLeave}>Home</PopupAction>
              <PopupAction icon="replay" style={popupRowAction} onPress={onRetry}>Retry</PopupAction>
            </PopupActionRow>
          }
        >
          <Text accessibilityLiveRegion="polite" style={s.issueMessage}>
            {artwork.issue === 'failed' ? "Arena artwork could not load." : "Arena artwork is taking longer to load…"}
          </Text>
        </GamePopup>
      ) : (
        <View style={s.loadingPill}>
          <SkinSurface kind="panel-purple" corner={12} />
          <Text accessibilityLiveRegion="polite" style={s.loadingText}>Preparing arena…</Text>
        </View>
      )}
    </View> : null}
  </View></GestureDetector>;
});
function GuideDot({ points, index }: { points: SharedValue<number[][]>; index: number }) {
  const style = useAnimatedStyle(() => {
    const p = points.value[index];
    return { opacity: p ? 1 : 0, transform: [{ translateX: (p?.[0] ?? 0) - 2 }, { translateY: (p?.[1] ?? 0) - 2 }] };
  });
  return <Animated.View style={[s.dot, style]} />;
}
function TrailSegment({ effects, index }: { effects: SharedValue<Effects>; index: number }) {
  const style = useAnimatedStyle(() => {
    const a = effects.value.trail[index], b = effects.value.trail[index + 1];
    const dx = (b?.[0] ?? 0) - (a?.[0] ?? 0), dy = (b?.[1] ?? 0) - (a?.[1] ?? 0);
    return { opacity: a && b ? .7 : 0, transform: [{ translateX: a?.[0] ?? 0 }, { translateY: (a?.[1] ?? 0) - 1.5 }, { rotate: `${Math.atan2(dy, dx)}rad` }, { scaleX: Math.max(1, Math.hypot(dx, dy)) }] };
  });
  return <Animated.View style={[s.trailSegment, style]} />;
}
function NativeEffects({ effects, pull }: { effects: SharedValue<Effects>; pull: SharedValue<typeof emptyPull> }) {
  const impact = useAnimatedStyle(() => ({ opacity: effects.value.impact ? 1 : 0, transform: [{ translateX: effects.value.x - 50 }, { translateY: effects.value.y - 50 }, { scale: effects.value.radius / 50 }] }));
  const anchor = useAnimatedStyle(() => ({ opacity: pull.value.active ? 1 : 0, transform: [{ translateX: pull.value.x - 12 }, { translateY: pull.value.y - 12 }] }));
  const tip = useAnimatedStyle(() => ({ opacity: pull.value.active ? 1 : 0, transform: [{ translateX: (pull.value.x + pull.value.dx) - 18 }, { translateY: (pull.value.y + pull.value.dy) - 18 }] }));
  const line = useAnimatedStyle(() => {
    const dx = pull.value.dx, dy = pull.value.dy;
    return { opacity: pull.value.active ? .7 : 0, transform: [{ translateX: pull.value.x }, { translateY: pull.value.y - 1 }, { rotate: `${Math.atan2(dy, dx)}rad` }, { scaleX: Math.max(1, Math.hypot(dx, dy)) }] };
  });
  return <>
    <Animated.View style={[s.impact, impact]} />
    <Animated.View style={[s.pullLine, line]} />
    <Animated.View style={[s.anchor, anchor]} />
    <Animated.View style={[s.tip, tip]} />
  </>;
}
function Actor({ frame, side, hero, onLoad, onError }: { frame: SharedValue<Frame>; side: number; hero: HeroId; onLoad: () => void; onError: (message: string) => void }) {
  const foot = battleFootAnchors[hero];
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: frame.value.bodies[side].x - 130 }, { translateY: frame.value.bodies[side].y - foot - 12 }, { rotate: `${frame.value.bodies[side].angle}deg` }] }));
  return <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [130, foot, 0] }, style]}><Image source={battleFighters[hero]} loading="eager" resizeMode="stretch" fadeDuration={0} onLoad={onLoad} onError={onError} style={{ width: 260, height: 370, transform: [{ scaleX: side ? -1 : 1 }] }} /></Animated.View>;
}
function Cup({ frame, onLoad, onError }: { frame: SharedValue<Frame>; onLoad: () => void; onError: (message: string) => void }) {
  const style = useAnimatedStyle(() => ({ opacity: frame.value.shot.visible ? 1 : 0, transform: [{ translateX: frame.value.shot.x - 24 }, { translateY: frame.value.shot.y - 24 }, { rotate: `${frame.value.shot.rotation}deg` }] }));
  return <Animated.View style={[{ position: "absolute", width: 48, height: 48 }, style]}><Image source={battleCup} loading="eager" resizeMode="contain" fadeDuration={0} onLoad={onLoad} onError={onError} style={{ width: 48, height: 48 }} /></Animated.View>;
}
const s = StyleSheet.create({
  dot: { position: "absolute", width: 4, height: 4, borderRadius: 2, backgroundColor: "#fff4d5" },
  trailSegment: { position: "absolute", width: 1, height: 3, backgroundColor: "#ffe2a4", transformOrigin: "left center" },
  pullLine: { position: "absolute", width: 1, height: 2, backgroundColor: "#fff0d2", transformOrigin: "left center" },
  impact: { position: "absolute", width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: "#ffdc8a", backgroundColor: "#ffdc8a33" },
  anchor: { position: "absolute", width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: "#fff0d2", backgroundColor: "#49304455" },
  tip: { position: "absolute", width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: "#ffd16e", backgroundColor: "#ffd16e55" },
  scenery: { position: "absolute", left: "-8%", top: "-8%", width: "116%", height: "116%" },
  sceneryImage: { width: "100%", height: "100%" },
  world: { position: "absolute", width: 3600, height: 2400, transformOrigin: "top left" },
  terrain: { position: "absolute", left: 0, top: 300, width: 3600, height: 1900 },
  loading: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, backgroundColor: "#21132c99" },
  loadingPill: { paddingHorizontal: 22, paddingVertical: 12 },
  loadingText: { color: "#fff0d2", fontSize: 16, fontWeight: "900" },
  issueMessage: { color: "#482b40", fontSize: 14, lineHeight: 20, fontWeight: "800", textAlign: "center" },
});
