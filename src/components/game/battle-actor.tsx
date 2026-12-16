import { useRef } from "react";
import { Image } from "@/components/game/game-image";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from "react-native-reanimated";
import {
  battleFighterPartLayout,
  battleFighterParts,
  battleFighters,
  battleFootAnchors,
  battleCup,
} from "@/game/podium/battle-art";
import type { HeroId } from "@/game/podium/catalog";
import type { Camera, RigPose } from "@/game/podium/rules";
import { rotationDegrees } from "@/game/podium/rotation";
import { armJoints, cupGrip, wristRotation, handHeading } from "@/game/podium/fighter-rig";
import { BattleVectorPart } from "./battle-vector-part";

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
  holdingCup: boolean;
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
  holdingCup: boolean;
};

type PartKey = keyof typeof battleFighterParts.chai;

function toPartPose(pose: RigPose, holdingCup: boolean): PartPose {
  "worklet";
  // Hip drop doubles as a subtle squash and stretch of the whole figure.
  const squash = Math.max(-0.04, Math.min(0.06, pose.squatY * 0.008));
  return { ...pose, holdingCup, scaleX: 1 + squash * 0.5, scaleY: 1 - squash };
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
  const partPose = useDerivedValue(() => toPartPose(frame.value.bodies[side].pose, frame.value.bodies[side].holdingCup));
  const rootStyle = useAnimatedStyle(() => {
    const body = frame.value.bodies[side];
    const p = partPose.value;
    if (hero === "scout") {
      return {
        transform: [
          { translateX: body.x - 130 },
          { translateY: body.y - foot + p.squatY },
          { rotate: rotationDegrees(body.angle) },
          { scaleX: p.scaleX },
          { scaleY: p.scaleY },
          { rotate: rotationDegrees(p.torso * (side ? -0.5 : 0.5)) },
        ],
      };
    }
    return {
      transform: [
        { translateX: body.x - 130 },
        { translateY: body.y - foot },
        { rotate: rotationDegrees(body.angle) },
        { scaleX: p.scaleX },
        { scaleY: p.scaleY },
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
  const layout = battleFighterPartLayout[hero];

  const markPartLoaded = (bit: number) => () => {
    loadedMask.current |= bit;
    if (loadedMask.current === 63) onLoad();
  };

  const legLStyle = useAnimatedStyle(() => ({ transform: [{ rotate: rotationDegrees(partPose.value.legL) }] }));
  const legRStyle = useAnimatedStyle(() => ({ transform: [{ rotate: rotationDegrees(partPose.value.legR) }] }));
  const torsoStyle = useAnimatedStyle(() => ({ transform: [{ rotate: rotationDegrees(partPose.value.torso) }] }));
  // Head targets describe gaze in fighter space; chest lean must not double it.
  const headStyle = useAnimatedStyle(() => ({ transform: [{ rotate: rotationDegrees(partPose.value.head - partPose.value.torso) }] }));

  const partStyle = (key: PartKey) => {
    const box = layout.parts[key];
    return { position: "absolute" as const, left: box.left, top: box.top, width: box.width, height: box.height };
  };

  return (
    <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [130, foot, 0] }, rootStyle]}>
      <View pointerEvents="none" style={{ width: 260, height: 370, transform: [{ scaleX: side ? -1 : 1 }] }}>
        <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.legL[0], layout.pivots.legL[1], 0] }, legLStyle]}>
          <BattleVectorPart hero={hero} part="legL" onLoad={markPartLoaded(1)} onError={onError} style={partStyle("legL")} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.legR[0], layout.pivots.legR[1], 0] }, legRStyle]}>
          <BattleVectorPart hero={hero} part="legR" onLoad={markPartLoaded(2)} onError={onError} style={partStyle("legR")} />
        </Animated.View>
        <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.waist[0], layout.pivots.waist[1], 0] }, torsoStyle]}>
          <ArticulatedArm hero={hero} arm="armR" partPose={partPose} onLoad={markPartLoaded(32)} onError={onError} />
          <BattleVectorPart hero={hero} part="torso" onLoad={markPartLoaded(8)} onError={onError} style={partStyle("torso")} />
          <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [layout.pivots.neck[0], layout.pivots.neck[1], 0] }, headStyle]}>
            <BattleVectorPart hero={hero} part="head" onLoad={markPartLoaded(16)} onError={onError} style={partStyle("head")} />
          </Animated.View>
          <ArticulatedArm hero={hero} arm="armL" partPose={partPose} onLoad={markPartLoaded(4)} onError={onError} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

// Clip the supplied vector arm into overlapping shoulder, forearm and hand
// sections. Each child inherits its parent's pivot before its own rotation.
function ArticulatedArm({ hero, arm, partPose, onLoad, onError }: {
  hero: "chai" | "rival";
  arm: "armL" | "armR";
  partPose: SharedValue<PartPose>;
  onLoad: () => void;
  onError: (message: string) => void;
}) {
  const layout = battleFighterPartLayout[hero];
  const box = layout.parts[arm];
  const shoulder = layout.pivots[arm];
  const { elbow, wrist } = armJoints[hero][arm];
  const [elbowX, elbowY] = elbow;
  const overlap = 10;
  const cropTop = elbowY - overlap;
  const shoulderStyle = useAnimatedStyle(() => ({ transform: [{ rotate: rotationDegrees(partPose.value[arm]) }] }));
  const elbowStyle = useAnimatedStyle(() => ({ transform: [{ rotate: rotationDegrees(partPose.value[arm === "armL" ? "elbowL" : "elbowR"]) }] }));
  const wristStyle = useAnimatedStyle(() => {
    const p = partPose.value;
    // Counter-rotate the wrist against the actual spring-driven chain, keeping
    // the thumb above the fingers while the cup is held, on either facing.
    return { transform: [{ rotate: rotationDegrees(arm === "armL" ? wristRotation(p) : 0) }] };
  });
  const cupStyle = useAnimatedStyle(() => ({
    opacity: arm === "armL" && partPose.value.holdingCup ? 1 : 0,
    transform: [{ rotate: rotationDegrees(-handHeading(partPose.value)) }],
  }));
  const imageStyle = { position: "absolute" as const, left: box.left, top: box.top, width: box.width, height: box.height };
  const loadedMask = useRef(0);
  const loaded = (bit: number) => () => {
    loadedMask.current |= bit;
    if (loadedMask.current === 15) onLoad();
  };
  return <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [shoulder[0], shoulder[1], 0] }, shoulderStyle]}>
    <View style={{ position: "absolute", width: 260, height: elbowY + overlap, overflow: "hidden" }}>
      <BattleVectorPart hero={hero} part={arm} onLoad={loaded(1)} onError={onError} style={imageStyle} />
    </View>
    <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [elbowX, elbowY, 0] }, elbowStyle]}>
      <View style={{ position: "absolute", top: cropTop, width: 260, height: wrist[1] + 6 - cropTop, overflow: "hidden" }}>
        <BattleVectorPart hero={hero} part={arm} onLoad={loaded(2)} onError={onError} style={{ ...imageStyle, top: box.top - cropTop }} />
      </View>
      <Animated.View style={[{ position: "absolute", width: 260, height: 370, transformOrigin: [wrist[0], wrist[1], 0] }, wristStyle]}>
        <Animated.View style={[{ position: "absolute", left: wrist[0] + cupGrip.offset[0] - cupGrip.size / 2, top: wrist[1] + cupGrip.offset[1] - cupGrip.size / 2, width: cupGrip.size, height: cupGrip.size }, cupStyle]}>
          <Image source={battleCup} loading="eager" resizeMode="contain" fadeDuration={0} onLoad={loaded(8)} onError={onError} style={{ width: cupGrip.size, height: cupGrip.size }} />
        </Animated.View>
        <View style={{ position: "absolute", top: wrist[1] - 6, width: 260, height: 370 - wrist[1] + 6, overflow: "hidden" }}>
          <BattleVectorPart hero={hero} part={arm} onLoad={loaded(4)} onError={onError} style={{ ...imageStyle, top: box.top - wrist[1] + 6 }} />
        </View>
      </Animated.View>
    </Animated.View>
  </Animated.View>;
}
