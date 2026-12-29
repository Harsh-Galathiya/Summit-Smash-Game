import { colors } from "@/game/podium/design-system";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, FadeInDown, FadeOutUp, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { battleCup } from "@/game/podium/battle-art";
import { Image } from "./game-image";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";

const enter = FadeInDown.duration(220).reduceMotion(ReduceMotion.System);
const exit = FadeOutUp.duration(160).reduceMotion(ReduceMotion.System);
const inset = 26;

/** Changes the line now and then, so a wait has something to read. */
function FunnyLines({ lines, every = 1500 }: { lines: readonly string[]; every?: number }) {
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTurn((now) => now + 1), every);
    return () => clearInterval(timer);
  }, [every]);
  return <View style={s.lines}>
    <Animated.View key={turn} entering={enter} exiting={exit} style={s.line}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={s.text}>{lines[turn % lines.length]}</Text>
    </Animated.View>
  </View>;
}

/** A thrown chai cup tumbles along the bar as it fills. `progress` runs from 0 to 1. */
export function LoadingBar({ progress, width, lines }: { progress: number; width: number; lines: readonly string[] }) {
  const still = useReducedMotion();
  const fill = useSharedValue(0);
  const tumble = useSharedValue(0);
  const room = width - inset * 2;
  useEffect(() => { fill.set(withTiming(progress, { duration: 380, easing: Easing.out(Easing.quad) })); }, [fill, progress]);
  useEffect(() => {
    if (!still) tumble.set(withRepeat(withTiming(1, { duration: 900, easing: Easing.linear }), -1));
    return () => { tumble.set(0); };
  }, [still, tumble]);
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  const cup = useAnimatedStyle(() => ({ transform: [
    { translateX: fill.get() * room - 15 }, { translateY: -Math.abs(Math.sin(tumble.get() * Math.PI)) * 9 }, { rotate: `${tumble.get() * 360}deg` },
  ] }));
  return <View style={[s.loader, { width }]}>
    <SkinSurface kind="panel-purple" corner={20} />
    <FunnyLines lines={lines} />
    <View>
      <View style={s.track}>
        <SkinSurface kind="progress-track" />
        <Animated.View style={[s.fill, bar]}><SkinSurface kind="progress-fill" /></Animated.View>
      </View>
      <Animated.View pointerEvents="none" style={[s.cup, cup]}><Image source={battleCup} accessible={false} resizeMode="contain" fadeDuration={0} style={s.cupArt} /></Animated.View>
    </View>
  </View>;
}

const s = StyleSheet.create({
  loader: { paddingHorizontal: inset, paddingTop: 10, paddingBottom: 15, gap: 9 },
  lines: { height: 20, alignItems: "center", justifyContent: "center" },
  line: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  text: { color: colors.cream, fontWeight: "800", fontSize: 14, lineHeight: 19 },
  track: { height: 13, borderRadius: 6, overflow: "hidden" },
  fill: { flex: 1, transformOrigin: "left center" },
  cup: { position: "absolute", left: 0, top: -11, width: 30, height: 30 },
  cupArt: { width: 30, height: 30 },
});
