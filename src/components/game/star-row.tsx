import { useEffect } from "react";
import { View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { playSound } from "@/game/podium/sound";
import Svg, { Path } from "react-native-svg";

/** Three result stars that pop in one after another. */
export function StarRow({ stars }: { stars: number }) {
  useEffect(() => {
    const timers = Array.from({ length: stars }, (_, i) => setTimeout(() => playSound("star", { rate: 1 + i * 0.15 }), 200 + i * 170));
    return () => timers.forEach(clearTimeout);
  }, [stars]);
  return (
    <View accessible accessibilityLabel={`${stars} of 3 stars`} style={{ flexDirection: "row", gap: 6 }}>
      {[0, 1, 2].map((i) => (
        <Animated.View key={i} entering={ZoomIn.delay(150 + i * 170).springify().damping(9)}>
          <Svg width={34} height={34} viewBox="0 0 26 26">
            <Path d="M13 1.8 L16.2 9 L24 9.7 L18 14.8 L19.9 22.4 L13 18.3 L6.1 22.4 L8 14.8 L2 9.7 L9.8 9 Z" fill={i < stars ? "#ffd23f" : "#55406b"} stroke={i < stars ? "#a8621a" : "#7b6691"} strokeWidth={1.6} strokeLinejoin="round" />
          </Svg>
        </Animated.View>
      ))}
    </View>
  );
}
