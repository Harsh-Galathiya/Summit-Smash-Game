import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

const reach = 92;

/** A finger that shows the pull-back move until the first throw. */
export function AimCoach({ right = false }: { right?: boolean }) {
  const still = useReducedMotion();
  const pull = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) return;
    pull.value = withRepeat(withSequence(
      withDelay(350, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) })),
      withDelay(450, withTiming(0, { duration: 160 })),
    ), -1);
    return () => { pull.value = 0; };
  }, [pull, still]);
  const finger = useAnimatedStyle(() => ({ transform: [{ translateX: -pull.value * reach * 0.76 }, { translateY: pull.value * reach * 0.65 }] }));
  const band = useAnimatedStyle(() => ({ opacity: pull.value > 0.05 ? 0.9 : 0, transform: [{ rotate: "139.5deg" }, { scaleX: Math.max(0.01, pull.value) }] }));
  return (
    <View pointerEvents="none" style={[s.coach, right && s.mirrored]}>
      <View style={s.start} />
      <Animated.View style={[s.band, band]} />
      <Animated.View style={[s.finger, finger]}>
        <Svg width={46} height={54} viewBox="0 0 46 54">
          <Circle cx={15} cy={11} r={9.5} fill="#ffe16966" />
          <Path d="M10 12 a5 5 0 0 1 10 0 V26 l14 3 q7 2 6 9 l-2 9 q-1 5 -7 5 H21 q-5 0 -8 -5 L5 35 q-2 -5 3 -5 l2 2 Z" fill="#fff3e2" stroke="#4b2e42" strokeWidth={2.6} strokeLinejoin="round" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  coach: { position: "absolute", left: "56%", top: "32%", width: 1, height: 1 },
  mirrored: { left: "44%", transform: [{ scaleX: -1 }] },
  start: { position: "absolute", left: -12, top: -12, width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: "#ffe169", backgroundColor: "#31204077" },
  band: { position: "absolute", left: 0, top: -2, width: reach, height: 4, borderRadius: 2, backgroundColor: "#ffe169", transformOrigin: "left center" },
  finger: { position: "absolute", left: -15, top: -11 },
});
