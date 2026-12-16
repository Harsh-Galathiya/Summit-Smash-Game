import { useRef } from "react";
import { Image } from "@/components/game/game-image";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from "react-native-reanimated";
import {
  battleFighterPartLayout,
  battleFighterParts,
  battleFighters,
  battleFootAnchors,
} from "@/game/podium/battle-art";
import type { HeroId } from "@/game/podium/catalog";
import type { Camera, RigPose } from "@/game/podium/rules";

export type BodyFrame = {
  x: number;
  y: number;
  angle: number;
  vx: number;
  vy: number;
  lift: number;
  spin: number;
  /** Spring-driven joint angles from the JointRig (degrees, squatY in px). */
  pose: RigPose;
};

export type BattleFrame = {
  camera: Camera;
  scale: number;
  shake: number;
  bodies: BodyFrame[];
  shot: { x: number; y: number; rotation: number; visible: boolean };
};

type PartPose = RigPose & {
  scaleX: number;
  scaleY: number;
};

type PartKey = keyof typeof battleFighterParts.chai;

function toPartPose(pose: RigPose): PartPose {
  "worklet";
  // Hip drop doubles as a subtle squash and stretch of the whole figure.
  const squash = Math.max(-0.04, Math.min(0.06, pose.squatY * 0.008));
  return { ...pose, scaleX: 1 + squash * 0.5, scaleY: 1 - squash };
}

export function BattleActor({
  frame,
  side,
  hero,
  onLoad,
  onError,
}: {
  frame: SharedValue<BattleFrame>;
  side: 0 | 1;
  hero: HeroId;
  onLoad: () => void;
  onError: (message: string) => void;
}) {
  const foot = battleFootAnchors[hero];
  const partPose = useDerivedValue(() => toPartPose(frame.value.bodies[side].pose));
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
