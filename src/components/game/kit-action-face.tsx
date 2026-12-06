import { useId } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";

const finishes = {
  gold: ["#ffedaa", "#ffbc48", "#ba5714", "#6e3119"],
  plum: ["#e0b3ed", "#ae53bf", "#6a287d", "#3c204a"],
  green: ["#e3f59f", "#a4cd3d", "#427317", "#294816"],
  blue: ["#c1ebfa", "#56a8dc", "#246392", "#233a5c"],
  gray: ["#dddce5", "#a3a0af", "#666477", "#403c50"],
} as const;

export type ActionTone = keyof typeof finishes;

export function KitActionFace({ tone }: { tone: ActionTone }) {
  const gradient = "action" + useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [shine, light, color, shadow] = finishes[tone];
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <Svg aria-hidden width="100%" height="100%" viewBox="0 0 176 48" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={gradient} x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0" stopColor={light} />
          <Stop offset="1" stopColor={color} />
        </LinearGradient>
      </Defs>
      <Path d="M12 1h152l11 11v24l-11 11H12L1 36V12Z" fill={shadow} />
      <Path d="M12 2h152l9 10v21l-10 11H13L3 33V12Z" fill={color} />
      <Path d="M13 3h150l9 10H4Z" fill={light} />
      <Path d="M15 7h146l7 8v16l-8 9H16l-8-9V15Z" fill={`url(#${gradient})`} />
      <Path d="M15 6h145l3 3H14l-5 6H7Z" fill={shine} />
      <Path d="M7 33h162l-8 9H15Z" fill={shadow} opacity={0.28} />
    </Svg>
  </View>;
}
