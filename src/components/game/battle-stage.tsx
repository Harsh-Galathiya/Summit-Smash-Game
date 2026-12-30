import { colors } from "@/game/podium/design-system";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { lookOf } from "@/game/podium/profile-data";
import { scheduleOnRN } from "react-native-worklets";
import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { StyleSheet, Vibration, View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from "react-native-reanimated";
import { type Battle, impactFeedbackDuration } from "@/game/podium/battle";
import { arenas } from "@/game/podium/catalog";
import { battleBackdrops } from "@/game/podium/battle-art";
import { playSound, prepareBattleSounds, setMusic, speak } from "@/game/podium/sound";
import { watchSounds } from "@/game/podium/sound-cues";
import { mouthAt } from "@/game/podium/voice-mouths";
import type { VoiceName } from "@/game/podium/voice-files";
import { terrainRules } from "@/game/podium/rules";
import { rotationDegrees } from "@/game/podium/rotation";
import type { Profile } from "@/game/podium/profile";
import { BattleScene3D, createInitialBattleScene3DState, type Character3DSnapshot } from "./battle-scene-3d";
import { PodiumText as Text } from "./podium-text";
import { GamePopup, PopupAction, PopupActionRow, popupRowAction } from "./game-popup";
import { MatchLoading } from "./match-loading";
import { BattleComics, type BattleComicsHandle } from "./battle-comics";
import { allBattleArtwork, artworkLoadReducer, initialArtworkLoad } from "@/game/podium/artwork-loading";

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

/** Copies one fighter into the drawn scene. The same objects are reused, so a match makes no garbage to clean up. */
function showBody(out: Character3DSnapshot, battle: Battle, side: 0 | 1) {
  const body = battle.bodies[side], aim = battle.aimOf(side), pulling = side === battle.turn && battle.playerThrows;
  const grip = battle.origin(side);
  out.x = body.x;
  out.y = battle.feet(side);
  out.angle = body.angle;
  out.lift = body.lift;
  out.pullActive = pulling && battle.aimPull.active;
  out.pullValid = pulling && battle.aimPull.valid;
  out.pullStrength = pulling ? battle.aimPull.strength : 0;
  out.aimAngle = aim.angle;
  out.aimPower = aim.power;
  out.holdingCup = battle.holdingCup(side);
  out.vx = body.vx;
  out.hp = battle.hp[side];
  out.gripX = grip[0];
  out.gripY = grip[1];
}

export const BattleStage = memo(function BattleStage({
  battle,
  profile,
  running,
  paused,
  onState,
  onRetry,
  onLeave,
}: {
  battle: Battle;
  profile: Profile;
  running: boolean;
  paused: boolean;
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
  const [introduced, setIntroduced] = useState(false);
  const loaded = artwork.loaded === allBattleArtwork && size.width > 0 && size.height > 0;
  // Fast phones still see who is fighting whom.
  const ready = loaded && introduced;
  useEffect(() => {
    const timer = setTimeout(() => setIntroduced(true), 1300);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (loaded || artwork.issue) return;
    const timeout = setTimeout(() => dispatchArtwork({ type: "timeout" }), 25_000);
    return () => clearTimeout(timeout);
  }, [loaded, artwork.issue]);

  const aspect = size.width / Math.max(1, size.height);
  const sling = useMemo(() => new terrainRules.SlingAim(), []);
  const arena = arenas.find((a) => a.id === profile.arena)!;
  const [player, opponent] = battle.heroes;
  const pull = useSharedValue<PullVisual>(emptyPull);
  const aiming = useSharedValue(false);
  /** 1 when the thrower stands on the left and pulls to the left, -1 for a friend on the right. */
  const facing = useSharedValue(1);
  const lastAimUpdate = useSharedValue(0);
  const lastGuideKeyRef = useRef("");
  const comic = useRef<BattleComicsHandle>(null);
  /** Survives a pause, so nothing is heard twice on resume. */
  const soundsRef = useRef<{ battle: Battle; hear: ReturnType<typeof watchSounds> } | null>(null);
  const voiceRef = useRef<{ side: number; line: VoiceName | null; age: number }>({ side: 0, line: null, age: 0 });
  useEffect(prepareBattleSounds, []);
  const lastReadoutKeyRef = useRef("");
  const scene3DRef = useRef(
    createInitialBattleScene3DState(battle.camera.snapshot(16 / 9), (x) => battle.terrain.height(x)),
  );
  const radius = terrainRules.pullRadius(size.height);

  const skipIntro = useCallback(() => battle.skipIntro(), [battle]);
  const beginAim = useCallback(
    (x: number, y: number) => {
      if (!battle.canAim()) return;
      sling.begin(battle.turn ? -x : x, y, size.height);
      battle.setAimPull(true, false, 0);
      lastReadoutKeyRef.current = `1/0/${battle.angle}/${battle.power}`;
      setDragReadout({ active: true, valid: false, angle: battle.angle, power: battle.power });
    },
    [battle, sling, size.height],
  );
  const moveAim = useCallback(
    (screenX: number, y: number) => {
      // The sling knows only one direction, so a friend on the right pulls in a mirror.
      const x = battle.turn ? -screenX : screenX;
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
      const body = s3d.bodies[battle.turn];
      body.aimAngle = battle.angle;
      body.aimPower = battle.power;
      body.pullActive = true;
      body.pullValid = !!aim.valid;
      body.pullStrength = strength;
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
      const aim = sling.release(battle.turn ? -x : x, y);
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
      if (!aiming.value) {
        scheduleOnRN(skipIntro);
        return;
      }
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
      const pullDx = -translationX * facing.value;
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
    const listen = soundsRef.current?.battle === battle ? soundsRef.current : { battle, hear: watchSounds(battle) };
    soundsRef.current = listen;
    if (battle.winner === null) setMusic("battle");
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
      const elapsed = previous ? (now - previous) / 1000 : 0;
      previous = now;
      // The match-winning hit plays in slow motion.
      const dt = battle.winner !== null && battle.phase === "impact" && battle.lastHitAge < 0.35 ? elapsed * 0.35 : elapsed;
      const camera = battle.step(dt, aspect);
      const nextCanAim = battle.canAim();
      if (nextCanAim !== canAim) {
        facing.set(battle.turn ? -1 : 1);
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
        if (profile.vibration && /HIT|HEADSHOT/.test(battle.feedback)) Vibration.vibrate(35);
      }
      const { cues, line } = listen.hear();
      for (const { sound, ...options } of cues) playSound(sound, options);
      if (line) {
        speak(line);
        // The panda speaks too, but only fighters have a mouth that moves.
        if (line === battle.speech?.voice) voiceRef.current = { side: battle.speech.side, line, age: 0 };
      }
      // The band stops for the result jingle.
      if (battle.winner !== null) setMusic(null);
      const s3d = scene3DRef.current, voice = voiceRef.current;
      voice.age += Math.min(0.1, elapsed);
      s3d.voiceSide = voice.side;
      s3d.voice = mouthAt(voice.line, voice.age);
      s3d.speaking = battle.speechTime > 0;
      s3d.camera = camera;
      s3d.shake = shake;
      s3d.phase = battle.phase;
      s3d.turn = battle.turn;
      s3d.windupProgress = battle.phase === "windup" ? Math.max(0, Math.min(1, 1 - battle.clock / Math.max(0.05, battle.windupDuration))) : 0;
      s3d.flightAge = battle.flightAge;
      s3d.winner = battle.winner;
      s3d.lastHitSide = battle.lastHitSide;
      s3d.lastHitAge = battle.lastHitAge;
      s3d.lastHitZone = battle.lastHitZone;
      s3d.lastMissSide = battle.lastMissSide;
      s3d.lastMissAge = battle.lastMissAge;
      s3d.lastPath = battle.lastPath;
      s3d.special = battle.activeSpecial();
      s3d.bounceAge = battle.bounceAge;
      s3d.dizzy[0] = battle.dizzy[0];
      s3d.dizzy[1] = battle.dizzy[1];
      for (const side of [0, 1]) {
        s3d.burn[side] = battle.burn[side];
        s3d.frozen[side] = battle.frozen[side];
        s3d.shield[side] = battle.shield[side];
      }
      s3d.wind = battle.wind;
      s3d.startled = battle.startled;
      s3d.introLeft = battle.phase === "intro" ? battle.clock : -99;
      showBody(s3d.bodies[0], battle, 0);
      showBody(s3d.bodies[1], battle, 1);
      const { shot } = battle;
      s3d.shot.visible = !!shot;
      if (shot) {
        s3d.shot.x = shot.x;
        s3d.shot.y = shot.y;
        s3d.shot.vx = shot.vx;
        s3d.shot.vy = shot.vy;
        s3d.shot.age = shot.age;
      }

      // Also shown for the Angle and Power buttons; hidden only while a pull is being cancelled.
      const guideActive = battle.canAim() && (!sling.start || sling.value.valid);
      const guideKey = guideActive ? `${battle.angle}/${battle.power}/${battle.wind}/${battle.special}` : "";
      if (guideKey !== lastGuideKeyRef.current) {
        s3d.guide = guideActive ? battle.guide() : [];
        lastGuideKeyRef.current = guideKey;
      }

      s3d.trail = battle.shot ? battle.trail : [];
      s3d.impact.active = impact;
      s3d.impact.age = impactAge;
      if (battle.impact) {
        s3d.impact.x = battle.impact.x;
        s3d.impact.y = battle.impact.y;
        s3d.impact.type = battle.impact.type;
      } else s3d.impact.type = "miss";
      s3d.impact.vx = battle.impactVelocity[0];
      s3d.impact.vy = battle.impactVelocity[1];

      const semantic = [
        battle.phase,
        battle.turn,
        battle.turnNumber,
        ...battle.hp,
        battle.wind,
        battle.feedbackTime > 0 ? battle.feedback : "",
        battle.opponentOffscreen(),
        battle.special,
      ].join("|");
      const aim = `${battle.angle}/${battle.power}`;
      comic.current?.follow(battle, camera, scale);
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
  }, [battle, running, ready, aspect, size.width, profile.shake, profile.vibration, sling, aiming, facing, pull, onState]);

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
          playerHero={player}
          opponentHero={opponent}
          arena={arena.id}
          outfit={lookOf(player, profile)}
          fallbackSource={battleBackdrops[arena.id]}
          still={ready && (paused || !running)}
          onLoad={onScene3DLoaded}
          onError={onScene3DFallbackError}
        />
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <BattleComics ref={comic} width={size.width} height={size.height} />
          <NativePullIndicator pull={pull} readout={dragReadout} right={battle.turn === 1} />
        </View>
        {ready ? null : artwork.issue ? (
          <View style={s.loading}>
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
          </View>
        ) : <MatchLoading arena={arena.id} player={player} opponent={opponent} />}
      </View>
    </GestureDetector>
  );
});

function NativePullIndicator({
  pull,
  readout,
  right,
}: {
  pull: SharedValue<PullVisual>;
  readout: { active: boolean; valid: boolean; angle: number; power: number };
  right: boolean;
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
          {readout.valid ? `${readout.angle}°  ·  ${readout.power}%` : right ? "Pull back →" : "← Pull back"}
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
  dragBadgeHint: { color: "#ffb2a8", fontSize: 12, fontWeight: "900" },
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
    backgroundColor: "#21132c99",
  },
  issueMessage: { color: colors.ink, fontSize: 14, lineHeight: 20, fontWeight: "800", textAlign: "center" },
});
