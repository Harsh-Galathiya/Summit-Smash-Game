import { useEffect, useId } from "react";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import Svg, { Defs, Path, RadialGradient, Stop } from "react-native-svg";

const rays = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2, b = a + Math.PI / 12;
  return `M100 100 L${100 + 100 * Math.cos(a)} ${100 + 100 * Math.sin(a)} L${100 + 100 * Math.cos(b)} ${100 + 100 * Math.sin(b)} Z`;
}).join(" ");

/** Slowly turning light behind something important. */
export function SunRays({ size, strength = 0.17 }: { size: number; strength?: number }) {
  // Each needs its own name: in a browser a gradient inside a hidden screen cannot be shared.
  const ray = `ray${useId().replace(/\W/g, "")}`;
  const still = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => {
    if (!still) turn.value = withRepeat(withTiming(360, { duration: 48_000, easing: Easing.linear }), -1);
    return () => { turn.value = 0; };
  }, [still, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  // Kept as one texture, so turning it costs next to nothing.
  return <Animated.View pointerEvents="none" renderToHardwareTextureAndroid shouldRasterizeIOS style={[{ position: "absolute", width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs><RadialGradient id={ray} gradientUnits="userSpaceOnUse" cx={100} cy={100} r={100}>
        <Stop offset={0} stopColor="#fff3b0" stopOpacity={strength * 1.5} /><Stop offset={0.55} stopColor="#fff3b0" stopOpacity={strength} /><Stop offset={1} stopColor="#fff3b0" stopOpacity={0} />
      </RadialGradient></Defs>
      <Path d={rays} fill={`url(#${ray})`} />
    </Svg>
  </Animated.View>;
}
