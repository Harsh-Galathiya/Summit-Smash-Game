import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { StyleSheet, Vibration, View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from "react-native-reanimated";
import { type Battle, impactFeedbackDuration } from "@/game/podium/battle";
import { arenas, type HeroId } from "@/game/podium/catalog";
import { battleBackdrops } from "@/game/podium/battle-art";
import { terrainRules, type Camera, type RigPose } from "@/game/podium/rules";
import { rotationDegrees } from "@/game/podium/rotation";
import type { Profile } from "@/game/podium/profile";
import { BattleScene3D, createInitialBattleScene3DState } from "./battle-scene-3d";
import { PodiumText as Text } from "./podium-text";
import { GamePopup, PopupAction, PopupActionRow, popupRowAction } from "./game-popup";
import { SkinSurface } from "./skin-surface";
import { allBattleArtwork, artworkLoadReducer, initialArtworkLoad } from "@/game/podium/artwork-loading";

export type BodyFrame = {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  lift: number;
  spin: number;
  pose: RigPose;
  holdingCup: boolean;
};

export type BattleFrame = {
  camera: Camera;
  scale: number;
  shake: number;
  bodies: BodyFrame[];
  shot: { x: number; y: number; rotation: number; visible: boolean };
};

type PullVisual = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  rawDx: number;
  rawDy: number;
  valid: boolean;
  angle: number;
  power: number;
  active: boolean;
};

const emptyPull: PullVisual = { x: 0, y: 0, dx: 0, dy: 0, rawDx: 0, rawDy: 0, valid: false, angle: 44, power: 20, active: false };

const bodySnapshots = (battle: Battle) =>
  battle.bodies.map((b, i) => ({
    x: b.x,
    y: battle.feet(i),
    angle: b.angle,
    vx: b.vx,
    vy: b.vy,
    lift: b.lift,
    spin: b.spin,
    pose: battle.pose(i),
    holdingCup: battle.holdingCup(i),
  }));

export const BattleStage = memo(function BattleStage({
  battle,
  profile,
  running,
  onState,
  onRetry,
  onLeave,
}: {
  battle: Battle;
  profile: Profile;
  running: boolean;
  onState: () => void;
  onRetry: () => void;
  onLeave: () => void;
}) {
  "use no memo";
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [artwork, dispatchArtwork] = useReducer(artworkLoadReducer, initialArtworkLoad);
  const [dragReadout, setDragReadout] = useState<{ active: boolean; valid: boolean; angle: number; power: number }>({
    active: false,
    valid: false,
    angle: 44,
    power: 20,
  });
  const ready = artwork.loaded === allBattleArtwork && size.width > 0 && size.height > 0;

  useEffect(() => {
    if (ready || artwork.issue) return;
    const timeout = setTimeout(() => dispatchArtwork({ type: "timeout" }), 25_000);
    return () => clearTimeout(timeout);
  }, [ready, artwork.issue]);

  const aspect = size.width / Math.max(1, size.height);
  const sling = useMemo(() => new terrainRules.SlingAim(), []);
  const arena = arenas.find((a) => a.id === profile.arena)!;
  const opponent: HeroId = profile.hero === "chai" ? "rival" : "chai";
  const pull = useSharedValue<PullVisual>(emptyPull);
  const aiming = useSharedValue(false);
  const lastAimUpdate = useSharedValue(0);
  const lastGuideKeyRef = useRef("");
  const lastReadoutKeyRef = useRef("");
  const scene3DRef = useRef(
    createInitialBattleScene3DState(battle.camera.snapshot(16 / 9), (x) => battle.terrain.height(x)),
  );
  // Slightly shorter, more ergonomic pull radius so a natural thumb drag reaches full power smoothly.
  const radius = Math.min(165, Math.max(95, size.height * 0.36));

  const beginAim = useCallback(
    (x: number, y: number) => {
      if (!battle.canAim()) return;
      sling.begin(x, y, size.height);
      battle.setAimPull(true, false, 0);
      lastReadoutKeyRef.current = `1/0/${battle.angle}/${battle.power}`;
      setDragReadout({ active: true, valid: false, angle: battle.angle, power: battle.power });
    },
    [battle, sling, size.height],
  );
  const moveAim = useCallback(
    (x: number, y: number) => {
      if (!sling.start) {
        if (!battle.canAim()) return;
        sling.begin(x, y, size.height);
      }
      const start = sling.start!;
      const aim = sling.move(x, y);
      if (aim.valid) battle.aim(aim.angle, aim.power);
      const strength = Math.min(1, Math.hypot(start[0] - x, y - start[1]) / radius);
      battle.setAimPull(true, !!aim.valid, strength);
      // Sync 3D arm pose & aim arc immediately with zero React re-render delay!
      const s3d = scene3DRef.current;
      s3d.bodies[0].aimAngle = battle.angle;
      s3d.bodies[0].aimPower = battle.power;
      s3d.bodies[0].pullActive = true;
      s3d.bodies[0].pullValid = !!aim.valid;
      s3d.bodies[0].pullStrength = strength;
      s3d.guide = aim.valid && battle.canAim() ? battle.guide() : [];
      const rKey = `1/${aim.valid ? 1 : 0}/${aim.valid ? aim.angle : battle.angle}/${aim.valid ? aim.power : battle.power}`;
      if (rKey !== lastReadoutKeyRef.current) {
        lastReadoutKeyRef.current = rKey;
        setDragReadout({
          active: true,
          valid: !!aim.valid,
          angle: aim.valid ? aim.angle : battle.angle,
          power: aim.valid ? aim.power : battle.power,
        });
      }
    },
    [battle, sling, size.height, radius],
  );
  const endAim = useCallback(
    (x: number, y: number, canceled: boolean) => {
      battle.setAimPull(false);
      scene3DRef.current.guide = [];
      lastGuideKeyRef.current = "";
      lastReadoutKeyRef.current = "";
      setDragReadout((prev) => (prev.active ? { ...prev, active: false } : prev));
      if (canceled || !sling.start) {
        sling.cancel();
        return;
      }
      const aim = sling.release(x, y);
      if (aim.valid) {
        battle.fire(aim.angle, aim.power);
      }
    },
    [battle, sling],
  );

  const gesture = usePanGesture({
    enabled: ready && running,
    minDistance: 0,
    maxPointers: 1,
    onBegin: ({ x, y }) => {
      "worklet";
      if (!aiming.value) return;
      pull.value = { x, y, dx: 0, dy: 0, rawDx: 0, rawDy: 0, valid: false, angle: 44, power: 20, active: true };
      lastAimUpdate.value = 0;
      scheduleOnRN(beginAim, x, y);
    },
    onUpdate: ({ translationX, translationY }) => {
      "worklet";
      const start = pull.value;
      if (!start.active || !aiming.value) return;
      const len = Math.hypot(translationX, translationY);
      const scale = Math.min(1, radius / Math.max(1, len));
      const pullDx = -translationX;
      const pullDy = translationY;
      const valid = pullDx >= 8 && len >= 18;
      const angle = Math.round(Math.max(18, Math.min(78, (Math.atan2(pullDy, pullDx) * 180) / Math.PI)));
      const power = Math.round(Math.max(20, Math.min(100, (len / radius) * 100)));
      pull.value = {
        ...start,
        dx: translationX * scale,
        dy: translationY * scale,
        rawDx: translationX,
        rawDy: translationY,
        valid,
        angle,
        power,
      };
      const now = Date.now();
      if (now - lastAimUpdate.value >= 16) {
        lastAimUpdate.value = now;
        scheduleOnRN(moveAim, start.x + translationX, start.y + translationY);
      }
    },
    onFinalize: ({ canceled }) => {
      "worklet";
      const start = pull.value;
      pull.value = emptyPull;
      if (start.active) {
        // Always release from the exact last tracked drag delta so quick flicks never miss.
        scheduleOnRN(endAim, start.x + start.rawDx, start.y + start.rawDy, canceled || !aiming.value);
      }
    },
  });

  useEffect(() => {
    if (!running || !ready) {
      sling.cancel();
      battle.setAimPull(false);
      aiming.set(false);
      pull.set(emptyPull);
      scene3DRef.current.guide = [];
      lastGuideKeyRef.current = "";
      return;
    }
    battle.prepareViewport(aspect);
    let canAim = false;
    let request = 0;
    let previous = 0;
    let nextFrame = 0;
    let active = true;
    let impactVersion = battle.impactVersion;
    let semanticKey = "";
    let aimHud = "";
    let lastHud = -Infinity;

    const tick = (now: number) => {
      if (!active) return;
      if (now + 1 < nextFrame) {
        request = requestAnimationFrame(tick);
        return;
      }
      nextFrame = Math.max(nextFrame + 1000 / 60, now + 1000 / 120);
      const dt = previous ? (now - previous) / 1000 : 0;
      previous = now;
      const camera = battle.step(dt, aspect, !!sling.start);
      const nextCanAim = battle.canAim();
      if (nextCanAim !== canAim) {
        aiming.set(nextCanAim);
        if (!nextCanAim) {
          sling.cancel();
          battle.setAimPull(false);
          pull.set(emptyPull);
          scene3DRef.current.guide = [];
          lastGuideKeyRef.current = "";
        }
        canAim = nextCanAim;
      }
      const scale = size.width / camera.width;
      const impact = battle.phase === "impact";
      const impactAge = impactFeedbackDuration - battle.feedbackTime;
      const impactShake = profile.shake && impact && impactAge < 0.3 ? Math.sin(now / 22) * 3 : 0;
      const shake = Math.max(
        -Math.max(0, 3600 - camera.x - camera.width) * scale,
        Math.min(camera.x * scale, impactShake),
      );
      if (impactVersion !== battle.impactVersion) {
        impactVersion = battle.impactVersion;
        if (profile.vibration && battle.feedback.includes("HIT")) Vibration.vibrate(35);
      }
      const bodies = bodySnapshots(battle);
      const s3d = scene3DRef.current;
      s3d.camera = camera;
      s3d.shake = shake;
      s3d.phase = battle.phase;
      s3d.turn = battle.turn;
      s3d.windupProgress = battle.phase === "windup" ? Math.max(0, Math.min(1, 1 - battle.clock / Math.max(0.05, battle.windupDuration))) : 0;
      s3d.flightAge = battle.flightAge;
      s3d.winner = battle.winner;
      s3d.lastHitSide = battle.lastHitSide;
      s3d.lastHitAge = battle.lastHitAge;
      s3d.bodies[0] = {
        x: bodies[0].x,
        y: bodies[0].y,
        groundY: battle.terrain.height(bodies[0].x),
        angle: bodies[0].angle,
        lift: bodies[0].lift,
        pullActive: battle.aimPull.active && battle.turn === 0,
        pullValid: battle.aimPull.valid && battle.turn === 0,
        pullStrength: battle.turn === 0 ? battle.aimPull.strength : 0,
        aimAngle: battle.angle,
        aimPower: battle.power,
        holdingCup: bodies[0].holdingCup,
      };
      s3d.bodies[1] = {
        x: bodies[1].x,
        y: bodies[1].y,
        groundY: battle.terrain.height(bodies[1].x),
        angle: bodies[1].angle,
        lift: bodies[1].lift,
        pullActive: false,
        pullValid: false,
        pullStrength: 0,
        aimAngle: battle.enemyAimAngle,
        aimPower: battle.enemyAimPower,
        holdingCup: bodies[1].holdingCup,
      };
      s3d.shot = {
        x: battle.shot?.x ?? 0,
        y: battle.shot?.y ?? 0,
        groundY: battle.shot ? battle.terrain.height(battle.shot.x) : 755,
        age: battle.shot?.age ?? 0,
        visible: !!battle.shot,
      };

      const guideActive = !!(sling.start && sling.value.valid && battle.canAim());
      const guideKey = guideActive ? `${battle.angle}/${battle.power}/${battle.wind}` : "";
      if (guideKey !== lastGuideKeyRef.current) {
        s3d.guide = guideActive ? battle.guide() : [];
        lastGuideKeyRef.current = guideKey;
      }

      s3d.trail = battle.shot ? battle.trail : [];
      s3d.impact = {
        x: battle.impact?.x ?? 0,
        y: battle.impact?.y ?? 0,
        groundY: battle.impact ? battle.terrain.height(battle.impact.x) : 755,
        age: impactAge,
        active: impact,
      };

      const semantic = [
        battle.phase,
        battle.turn,
        battle.turnNumber,
        ...battle.hp,
        battle.wind,
        battle.feedbackTime > 0 ? battle.feedback : "",
      ].join("|");
      const aim = `${battle.angle}/${battle.power}`;
      if (semantic !== semanticKey || (aim !== aimHud && now - lastHud >= 60)) {
        semanticKey = semantic;
        aimHud = aim;
        lastHud = now;
        onState();
      }
      if (battle.phase !== "ended") request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(request);
      sling.cancel();
      battle.setAimPull(false);
    };
  }, [battle, running, ready, aspect, size.width, profile.shake, profile.vibration, sling, aiming, pull, onState]);

  const onScene3DLoaded = useCallback(() => {
    dispatchArtwork({ type: "loaded", bit: allBattleArtwork });
  }, []);
  const onScene3DFallbackError = useCallback(
    (message: string) => {
      if (__DEV__) console.warn(`3D scene fallback engaged (${arena.id}): ${message}`);
    },
    [arena.id],
  );

  return (
    <GestureDetector gesture={gesture}>
      <View
        style={{ flex: 1, overflow: "hidden", backgroundColor: arena.sky }}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          battle.prepareViewport(width / Math.max(1, height));
          scene3DRef.current.camera = battle.camera.snapshot(width / Math.max(1, height));
          setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
        }}
      >
        <BattleScene3D
          sceneStateRef={scene3DRef}
          terrainPoints={battle.terrain.points}
          playerHero={profile.hero}
          opponentHero={opponent}
          fallbackSource={battleBackdrops[arena.id]}
          onLoad={onScene3DLoaded}
          onError={onScene3DFallbackError}
        />
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <NativePullIndicator pull={pull} readout={dragReadout} />
        </View>
        {!ready ? (
          <View pointerEvents={artwork.issue ? "auto" : "none"} style={s.loading}>
            {artwork.issue ? (
              <GamePopup
                title={artwork.issue === "failed" ? "Loading failed" : "Slow connection"}
                maxWidth={400}
                actions={
                  <PopupActionRow>
                    <PopupAction secondary icon="home" style={popupRowAction} onPress={onLeave}>
                      Home
                    </PopupAction>
                    <PopupAction icon="replay" style={popupRowAction} onPress={onRetry}>
                      Retry
                    </PopupAction>
                  </PopupActionRow>
                }
              >
                <Text accessibilityLiveRegion="polite" style={s.issueMessage}>
                  {artwork.issue === "failed" ? "Arena artwork could not load." : "Arena artwork is taking longer to load…"}
                </Text>
              </GamePopup>
            ) : (
              <View style={s.loadingPill}>
                <SkinSurface kind="panel-purple" corner={12} />
                <Text accessibilityLiveRegion="polite" style={s.loadingText}>
                  Preparing 3D arena…
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </View>
    </GestureDetector>
  );
});

function NativePullIndicator({
  pull,
  readout,
}: {
  pull: SharedValue<PullVisual>;
  readout: { active: boolean; valid: boolean; angle: number; power: number };
}) {
  const isValid = useDerivedValue(() => pull.value.valid);
  const anchor = useAnimatedStyle(() => ({
    opacity: pull.value.active ? 1 : 0,
    borderColor: isValid.value ? "#ffe169" : "#ff8a7a",
    transform: [{ translateX: pull.value.x - 16 }, { translateY: pull.value.y - 16 }],
  }));
  const tip = useAnimatedStyle(() => ({
    opacity: pull.value.active ? 1 : 0,
    borderColor: isValid.value ? "#ffd16e" : "#ff6b6b",
    backgroundColor: isValid.value ? "#ffd16e66" : "#ff6b6b44",
    transform: [{ translateX: pull.value.x + pull.value.dx - 22 }, { translateY: pull.value.y + pull.value.dy - 22 }],
  }));
  const line = useAnimatedStyle(() => {
    const dx = pull.value.dx;
    const dy = pull.value.dy;
    return {
      opacity: pull.value.active ? 0.92 : 0,
      backgroundColor: isValid.value ? "#ffe169" : "#ff8a7a",
      transform: [
        { translateX: pull.value.x },
        { translateY: pull.value.y - 2 },
        { rotate: rotationDegrees((Math.atan2(dy, dx) * 180) / Math.PI) },
        { scaleX: Math.max(1, Math.hypot(dx, dy)) },
      ],
    };
  });
  const badge = useAnimatedStyle(() => ({
    opacity: pull.value.active ? 1 : 0,
    transform: [{ translateX: pull.value.x - 54 }, { translateY: Math.max(60, pull.value.y - 58) }],
  }));

  return (
    <>
      <Animated.View style={[s.pullLine, line]} />
      <Animated.View style={[s.anchor, anchor]} />
      <Animated.View style={[s.tip, tip]} />
      <Animated.View style={[s.dragBadge, badge]}>
        <Text style={readout.valid ? s.dragBadgeText : s.dragBadgeHint}>
          {readout.valid ? `${readout.angle}°  ·  ${readout.power}%` : "← Pull back"}
        </Text>
      </Animated.View>
    </>
  );
}

const s = StyleSheet.create({
  pullLine: { position: "absolute", width: 1, height: 4, borderRadius: 2, transformOrigin: "left center" },
  anchor: {
    position: "absolute",
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 3,
    backgroundColor: "#31204077",
  },
  tip: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
  },
  dragBadge: {
    position: "absolute",
    width: 108,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: "#2e1c3ee6",
    borderWidth: 1.5,
    borderColor: "#ffd16e",
    alignItems: "center",
  },
  dragBadgeText: { color: "#ffe99e", fontSize: 12, fontWeight: "900", fontVariant: ["tabular-nums"] },
  dragBadgeHint: { color: "#ffb2a8", fontSize: 11, fontWeight: "900" },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    backgroundColor: "#21132c99",
  },
  loadingPill: { paddingHorizontal: 22, paddingVertical: 12 },
  loadingText: { color: "#fff0d2", fontSize: 16, fontWeight: "900" },
  issueMessage: { color: "#482b40", fontSize: 14, lineHeight: 20, fontWeight: "800", textAlign: "center" },
});
