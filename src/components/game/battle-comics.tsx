import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import type { Battle } from "@/game/podium/battle";
import type { Camera } from "@/game/podium/rules";
import { PodiumText as Text } from "./podium-text";

export type BattleComicsHandle = {
  /** Called every frame by the stage; React only renders when the words change. */
  follow(battle: Battle, camera: Camera, scale: number): void;
};

const bubbleWidth = 190;
/** Room for the longest cry, "MY BAMBOO!". */
const wordWidth = 300;
/** A little longer than the word takes to pop up, stay and fade, in milliseconds. */
const wordTime = 1200;
/** The trick buttons stand at the left edge, so bubbles start beside them. */
const leftEdge = 78;

/** Speech bubbles above the fighters and comic words where a throw lands. */
export const BattleComics = forwardRef<BattleComicsHandle, { width: number; height: number }>(function BattleComics({ width, height }, ref) {
  "use no memo";
  const [speech, setSpeech] = useState<{ text: string; side: number } | null>(null);
  const [word, setWord] = useState<{ text: string; damage: number; combo: number } | null>(null);
  const seen = useRef({ speech: 0, talking: false, comic: 0, wordUntil: 0 });
  const bubble = useSharedValue({ x: 0, y: 0 });
  const bubbleShow = useSharedValue(0);
  const burst = useSharedValue({ x: 0, y: 0 });
  const burstShow = useSharedValue(0);

  useImperativeHandle(ref, () => ({
    follow(battle, camera, scale) {
      const now = seen.current;
      const line = battle.speech;
      const talking = !!line && battle.speechTime > 0;
      if (line && talking) {
        if (line.version !== now.speech) {
          now.speech = line.version;
          setSpeech({ text: line.text, side: line.side });
          bubbleShow.value = 0;
          bubbleShow.value = withSpring(1, { damping: 11, stiffness: 220 });
        }
        // Follow the loser's head down as the body topples.
        const fallen = battle.winner !== null && battle.winner !== line.side ? Math.max(0, Math.min(1, (battle.lastHitAge - 0.4) / 0.6)) : 0;
        const x = (battle.bodies[line.side].x - camera.x) * scale;
        const y = (battle.feet(line.side) - (372 - fallen * 180) - camera.y) * scale;
        // The trick buttons of the second friend stand at the right edge.
        const rightEdge = battle.versus ? leftEdge : 8;
        // Bubbles belong to a visible fighter, and stay clear of the health bars.
        const visible = x > -20 && x < width + 20;
        bubble.value = visible ? { x: Math.max(leftEdge, Math.min(width - bubbleWidth - rightEdge, x - bubbleWidth / 2)), y: Math.max(66, Math.min(height - 120, y - 44)) } : { x: -999, y: 0 };
      }
      if (now.talking && !talking) bubbleShow.value = withTiming(0, { duration: 160 });
      now.talking = talking;

      const hit = battle.comic, clock = performance.now();
      // Once the word has faded there is nothing left to move.
      if (hit && (hit.version !== now.comic || clock < now.wordUntil)) {
        if (hit.version !== now.comic) {
          now.comic = hit.version;
          now.wordUntil = clock + wordTime;
          setWord({ text: hit.text, damage: hit.damage, combo: hit.combo });
          burstShow.value = 0;
          burstShow.value = withSequence(withTiming(1.2, { duration: 110 }), withTiming(1, { duration: 90 }), withDelay(650, withTiming(0, { duration: 180 })));
        }
        // Beside the fighter, on the open side, below the speech bubble, so nothing covers the hit.
        const side = hit.x > battle.bodies[battle.lastHitSide ?? 1].x ? 1 : -1;
        // A startled animal gets its cry right above it.
        const cry = hit.damage === 0;
        const x = (hit.x + (cry ? 0 : side * 230) - camera.x) * scale;
        const y = ((cry ? hit.y - 60 : Math.max(hit.y - 90, battle.feet(battle.lastHitSide ?? 1) - 215)) - camera.y) * scale;
        burst.value = { x: Math.max(leftEdge + wordWidth / 2, Math.min(width - wordWidth / 2 - 8, x)) - wordWidth / 2, y: Math.max(96, Math.min(height - 120, y)) - 34 };
      }
    },
  }), [width, height, bubble, bubbleShow, burst, burstShow]);

  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, bubbleShow.value * 1.5),
    transform: [{ translateX: bubble.value.x }, { translateY: bubble.value.y }, { scale: 0.4 + bubbleShow.value * 0.6 }],
  }));
  const burstStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, burstShow.value * 1.5),
    transform: [{ translateX: burst.value.x }, { translateY: burst.value.y - burstShow.value * 6 }, { rotate: "-7deg" }, { scale: 0.3 + burstShow.value * 0.7 }],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[s.bubbleWrap, bubbleStyle]}>
        {speech ? (
          <>
            <View style={s.bubble}><Text maxFontSizeMultiplier={1.2} style={s.speech}>{speech.text}</Text></View>
            <View style={s.tail} />
          </>
        ) : null}
      </Animated.View>
      <Animated.View style={[s.burst, burstStyle]}>
        {word ? (
          <>
            <Text maxFontSizeMultiplier={1.1} numberOfLines={1} style={s.word}>{word.text}</Text>
            {word.damage ? <Text maxFontSizeMultiplier={1.1} style={s.damage}>−{word.damage}</Text> : null}
            {word.combo >= 2 ? <Text maxFontSizeMultiplier={1.1} style={s.combo}>COMBO ×{word.combo}</Text> : null}
          </>
        ) : null}
      </Animated.View>
    </View>
  );
});

const s = StyleSheet.create({
  bubbleWrap: { position: "absolute", left: 0, top: 0, width: bubbleWidth, alignItems: "center" },
  bubble: { maxWidth: bubbleWidth, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, borderWidth: 2.5, borderColor: "#3a2145", backgroundColor: "#fffaf0" },
  speech: { color: "#3a2145", fontSize: 14, lineHeight: 18, fontWeight: "900", textAlign: "center" },
  tail: { width: 12, height: 12, marginTop: -7, backgroundColor: "#fffaf0", borderRightWidth: 2.5, borderBottomWidth: 2.5, borderColor: "#3a2145", transform: [{ rotate: "45deg" }] },
  burst: { position: "absolute", left: 0, top: 0, width: wordWidth, alignItems: "center" },
  word: { color: "#ffe14d", fontSize: 36, lineHeight: 42, fontWeight: "900", textShadowColor: "#7a1f3d", textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 5 },
  combo: { color: "#8dff9a", fontSize: 17, lineHeight: 21, fontWeight: "900", textShadowColor: "#1d4a2c", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 },
  damage: { color: "#ffffff", fontSize: 21, lineHeight: 25, fontWeight: "900", textShadowColor: "#7a1f3d", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 4 },
});
