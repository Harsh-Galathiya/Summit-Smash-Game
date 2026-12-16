import { useRef } from "react";
import { Image } from "@/components/game/game-image";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from "react-native-reanimated";
import type { Battle } from "@/game/podium/battle";
import {
  battleFighterPartLayout,
  battleFighterParts,
  battleFighters,
  battleFootAnchors,
} from "@/game/podium/battle-art";
import type { HeroId } from "@/game/podium/catalog";
import type { Camera } from "@/game/podium/rules";

export type BodyFrame = {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  lift: number;
  spin: number;
};

export type ActorPoseState = {
  phase: Battle["phase"];
  turn: number;
  clock: number;
  windupDuration: number;
  flightAge: number;
  aimAngle: number;
  aimPower: number;
  shotAngle: number;
  shotPower: number;
  enemyAimAngle: number;
  enemyAimPower: number;
  winner: number | null;
  lastHitSide: number | null;
  lastHitAge: number;
  time: number;
};

export type PullState = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  active: boolean;
};

export type BattleFrame = {
  camera: Camera;
  scale: number;
  shake: number;
  bodies: BodyFrame[];
  shot: { x: number; y: number; rotation: number; visible: boolean };
  pose: ActorPoseState;
};

type PartPose = {
  torso: number;
  head: number;
  armL: number;
  armR: number;
  legL: number;
  legR: number;
  squatY: number;
  scaleX: number;
  scaleY: number;
};

type PartKey = keyof typeof battleFighterParts.chai;

function clamp(value: number, min: number, max: number): number {
  "worklet";
  return Math.max(min, Math.min(max, value));
}

function lerp(from: number, to: number, t: number): number {
  "worklet";
  return from + (to - from) * t;
}

function computeActorPose(
  pose: ActorPoseState,
  body: BodyFrame,
  pull: PullState,
  pullRadius: number,
  side: number,
): PartPose {
  "worklet";
  const t = pose.time + side * 1.9;
  const breathe = Math.sin(t * 2.5);
  let torso = breathe * 1.4;
  let head = -breathe * 1.2;
  let armL = 5 + breathe * 2.5;
  let armR = -6 - breathe * 2.5;
  let legL = 0;
  let legR = 0;
  let squatY = Math.abs(breathe);

  const isTurn = pose.turn === side;

  if (side === 0 && pose.phase === "aim" && isTurn) {
    let angle = pose.aimAngle;
    let powerNorm = (pose.aimPower - 20) / 80;
    if (pull.active) {
      const pullX = -pull.dx;
      const pullY = pull.dy;
      const dist = Math.hypot(pullX, pullY);
      if (pullX >= 12 && dist >= 20) {
        angle = clamp((Math.atan2(pullY, pullX) * 180) / Math.PI, 18, 78);
        powerNorm = clamp((dist / Math.max(1, pullRadius) - 0.2) / 0.8, 0.15, 1);
      } else {
        powerNorm = clamp(dist / Math.max(1, pullRadius), 0.1, 0.45);
      }
    } else {
      powerNorm *= 0.65;
    }
    armR = -(72 + angle * 0.85) - powerNorm * 12;
    armL = 14 + powerNorm * 22;
    torso = -(3 + powerNorm * 7 + (angle - 42) * 0.08);
    head = -(angle * 0.22);
    legL = 4 + powerNorm * 6;
    legR = -(5 + powerNorm * 7);
    squatY = powerNorm * 4.5;
  } else if (side === 1 && pose.phase === "enemy" && isTurn) {
    const searchProg = clamp(1 - pose.clock / 0.36, 0, 1);
    const searchWobble = (1 - searchProg) * Math.sin(pose.time * 7.5) * 6;
    const angle = pose.enemyAimAngle + searchWobble;
    const powerNorm = clamp(0.25 + searchProg * 0.55 * (pose.enemyAimPower / 100), 0.15, 0.9);
    armR = -(72 + angle * 0.85) - powerNorm * 10;
    armL = 14 + powerNorm * 20;
    torso = -(3 + powerNorm * 6 + (angle - 42) * 0.07);
    head = -(angle * 0.22);
    legL = 4 + powerNorm * 5;
    legR = -(5 + powerNorm * 6);
    squatY = powerNorm * 4;
  } else if (pose.phase === "windup" && isTurn) {
    const dur = Math.max(0.05, pose.windupDuration);
    const u = clamp(1 - pose.clock / dur, 0, 1);
    const e = u * u * (3 - 2 * u);
    const startArmR = -(72 + pose.shotAngle * 0.85) - ((pose.shotPower - 20) / 80) * 10;
    armR = lerp(startArmR, -162, e);
    armL = lerp(22, 42, e);
    torso = lerp(-6, -13, e);
    head = lerp(-9, -10, e);
    legL = lerp(6, 12, e);
    legR = lerp(-7, -12, e);
    squatY = 5.5 * e;
  } else if ((pose.phase === "flight" || pose.phase === "impact") && isTurn && pose.flightAge < 0.85) {
    const ft = Math.max(0, pose.flightAge);
    const snap = clamp(ft / 0.13, 0, 1);
    const snapEase = 1 - (1 - snap) * (1 - snap) * (1 - snap);
    const releaseArmR = -(84 + pose.shotAngle * 0.22);
    if (ft <= 0.18) {
      armR = lerp(-162, releaseArmR, snapEase);
      armL = lerp(42, 34, snapEase);
      torso = lerp(-13, 11, snapEase);
      head = lerp(-10, 4, snapEase);
      legL = lerp(12, 10, snapEase);
      legR = lerp(-12, -13, snapEase);
      squatY = lerp(5, -4, snapEase);
    } else {
      const s = clamp((ft - 0.18) / 0.67, 0, 1);
      const settle = s * s * (3 - 2 * s);
      armR = lerp(releaseArmR, -18, settle);
      armL = lerp(34, 8, settle);
      torso = lerp(11, -1, settle);
      head = lerp(4, -8, settle);
      legL = lerp(10, 3, settle);
      legR = lerp(-13, -3, settle);
      squatY = lerp(-4, 0, settle);
    }
  } else if (pose.phase === "flight" && !isTurn) {
    torso = -3;
    head = -10;
    armR = -16;
    armL = 12;
    legL = 5;
    legR = -5;
    squatY = 1;
  }

  if (pose.winner !== null && (pose.phase === "impact" || pose.phase === "ended")) {
    if (pose.winner === side) {
      armR = -148 + Math.sin(pose.time * 8.5) * 10;
      armL = 142 - Math.sin(pose.time * 8.5) * 10;
      head = -9;
      torso = Math.sin(pose.time * 4.2) * 3;
      legL = 6;
      legR = -6;
      squatY = -Math.abs(Math.sin(pose.time * 5.5)) * 7;
    } else {
      torso = 12;
      head = 18;
      armR = -12;
      armL = 10;
      legL = 7;
      legR = -7;
      squatY = 7;
    }
  }

  // Dynamic physics reaction from ImpactBody knockback, lift, spin, and landing shock.
  const facing = side === 0 ? 1 : -1;
  const localVx = body.vx * facing;
  const localSpin = body.spin * facing;
  const knock = clamp(Math.abs(localVx) / 190, 0, 1.25);
  const air = clamp(body.lift / 26, 0, 1.25);
  const hitDecay = pose.lastHitSide === side && pose.lastHitAge < 0.78 ? 1 - pose.lastHitAge / 0.78 : 0;
  const react = clamp(Math.max(knock, air, hitDecay), 0, 1);

  if (react > 0.01) {
    const flailArmR = clamp(-132 - body.vy * 0.06, -162, -62);
    const flailArmL = clamp(106 + body.vy * 0.05, 45, 145);
    armR = lerp(armR, flailArmR, react);
    armL = lerp(armL, flailArmL, react);
    torso += clamp(localVx * 0.038 + localSpin * 0.042, -14, 14) * react;
    head += (clamp(localVx * 0.045 - air * 10, -18, 12) + Math.sin(pose.time * 24) * hitDecay * 7) * react;
    const kick = Math.sin(pose.time * 18) * air * 6;
    legL = lerp(legL, 14 + air * 11 + kick, react);
    legR = lerp(legR, -14 - air * 11 + kick, react);
    if (body.lift < 4 && hitDecay > 0.12) squatY += hitDecay * 6;
    else squatY -= air * 2.5;
  }

  const squash = clamp(squatY * 0.008, -0.04, 0.06);
  return { torso, head, armL, armR, legL, legR, squatY, scaleX: 1 + squash * 0.5, scaleY: 1 - squash };
}

export function BattleActor({
  frame,
  pull,
  pullRadius,
  side,
  hero,
  onLoad,
  onError,
}: {
  frame: SharedValue<BattleFrame>;
  pull: SharedValue<PullState>;
  pullRadius: number;
  side: 0 | 1;
  hero: HeroId;
  onLoad: () => void;
  onError: (message: string) => void;
}) {
  const foot = battleFootAnchors[hero];
  const partPose = useDerivedValue(() =>
    computeActorPose(frame.value.pose, frame.value.bodies[side], pull.value, pullRadius, side),
  );
  const rootStyle = useAnimatedStyle(() => {
    const body = frame.value.bodies[side];
    const p = partPose.value;
    if (hero === "scout") {
      return {
        transform: [
          { translateX: body.x - 130 },
          { translateY: body.y - foot - 12 + p.squatY },
          { rotate: `${body.angle}deg` },
          { scaleX: p.scaleX },
          { scaleY: p.scaleY },
          { rotate: `${p.torso * (side ? -0.5 : 0.5)}deg` },
        ],
      };
    }
    return {
      transform: [
        { translateX: body.x - 130 },
        { translateY: body.y - foot - 12 + p.squatY },
        { rotate: `${body.angle}deg` },
      ],
    };
  });

  if (hero === "scout") {
    return (
      <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [130, foot, 0] }, rootStyle]}>
        <Image
          source={battleFighters.scout}
          loading="eager"
          resizeMode="stretch"
          fadeDuration={0}
          onLoad={onLoad}
          onError={onError}
          style={{ width: 260, height: 370, transform: [{ scaleX: side ? -1 : 1 }] }}
        />
      </Animated.View>
    );
  }

  return (
    <ArticulatedActor
      hero={hero}
      side={side}
      foot={foot}
      partPose={partPose}
      rootStyle={rootStyle}
      onLoad={onLoad}
      onError={onError}
    />
  );
}

function ArticulatedActor({
  hero,
  side,
  foot,
  partPose,
  rootStyle,
  onLoad,
  onError,
}: {
  hero: "chai" | "rival";
  side: 0 | 1;
  foot: number;
  partPose: SharedValue<PartPose>;
  rootStyle: ReturnType<typeof useAnimatedStyle>;
  onLoad: () => void;
  onError: (message: string) => void;
}) {
  const loadedMask = useRef(0);
  const parts = battleFighterParts[hero];
  const layout = battleFighterPartLayout[hero];

  const markPartLoaded = (bit: number) => () => {
    loadedMask.current |= bit;
    if (loadedMask.current === 63) onLoad();
  };

  const legLStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${partPose.value.legL}deg` }] }));
  const legRStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${partPose.value.legR}deg` }] }));
  const torsoStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${partPose.value.torso}deg` }] }));
  const headStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${partPose.value.head}deg` }] }));
  const armLStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${partPose.value.armL}deg` }] }));
  const armRStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${partPose.value.armR}deg` }] }));

  const partStyle = (key: PartKey) => {
    const box = layout.parts[key];
    return { position: "absolute" as const, left: box.left, top: box.top, width: box.width, height: box.height };
  };

  return (
    <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [130, foot, 0] }, rootStyle]}>
      <View pointerEvents="none" style={{ width: 260, height: 370, transform: [{ scaleX: side ? -1 : 1 }] }}>
        <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.legL[0], layout.pivots.legL[1], 0] }, legLStyle]}>
          <Image source={parts.legL} loading="eager" resizeMode="stretch" fadeDuration={0} onLoad={markPartLoaded(1)} onError={onError} style={partStyle("legL")} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.legR[0], layout.pivots.legR[1], 0] }, legRStyle]}>
          <Image source={parts.legR} loading="eager" resizeMode="stretch" fadeDuration={0} onLoad={markPartLoaded(2)} onError={onError} style={partStyle("legR")} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.waist[0], layout.pivots.waist[1], 0] }, torsoStyle]}>
          <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.armL[0], layout.pivots.armL[1], 0] }, armLStyle]}>
            <Image source={parts.armL} loading="eager" resizeMode="stretch" fadeDuration={0} onLoad={markPartLoaded(4)} onError={onError} style={partStyle("armL")} />
          </Animated.View>
          <Image source={parts.torso} loading="eager" resizeMode="stretch" fadeDuration={0} onLoad={markPartLoaded(8)} onError={onError} style={partStyle("torso")} />
          <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.neck[0], layout.pivots.neck[1], 0] }, headStyle]}>
            <Image source={parts.head} loading="eager" resizeMode="stretch" fadeDuration={0} onLoad={markPartLoaded(16)} onError={onError} style={partStyle("head")} />
          </Animated.View>
          <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.armR[0], layout.pivots.armR[1], 0] }, armRStyle]}>
            <Image source={parts.armR} loading="eager" resizeMode="stretch" fadeDuration={0} onLoad={markPartLoaded(32)} onError={onError} style={partStyle("armR")} />
          </Animated.View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}
