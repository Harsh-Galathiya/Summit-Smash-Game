import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import Svg, { Circle, Path } from "react-native-svg";
import { specials, type SpecialId } from "@/game/podium/specials";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";

const ink = "#4b2e42";

export function SpecialIcon({ id, size = 26 }: { id: SpecialId; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 26 26">
      {id === "giant" ? (
        <>
          <Circle cx={15} cy={11} r={9} fill="#ff7a3d" stroke={ink} strokeWidth={2} />
          <Circle cx={12} cy={8} r={2.4} fill="#ffd9b8" />
          <Circle cx={4.5} cy={21} r={2.8} fill="#ffb02e" stroke={ink} strokeWidth={1.6} />
        </>
      ) : id === "bouncy" ? (
        <>
          <Path d="M2 21 Q5.5 5 9 21 Q12.5 10 16 21" fill="none" stroke={ink} strokeWidth={2.2} strokeLinecap="round" strokeDasharray="3 2.6" />
          <Circle cx={20} cy={13} r={4.6} fill="#5cc04a" stroke={ink} strokeWidth={2} />
          <Path d="M1 24 H25" stroke={ink} strokeWidth={2} strokeLinecap="round" />
        </>
      ) : (
        <>
          <Path d="M13 1.8 L16.2 9 L24 9.7 L18 14.8 L19.9 22.4 L13 18.3 L6.1 22.4 L8 14.8 L2 9.7 L9.8 9 Z" fill="#ffd23f" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
          <Path d="M10.3 11.2 l2 2 m0 -2 l-2 2 M14.2 11.2 l2 2 m0 -2 l-2 2" stroke={ink} strokeWidth={1.4} strokeLinecap="round" />
        </>
      )}
    </Svg>
  );
}

/** One-use trick throws, beside the player so the thumb reaches them before a pull. */
export const SpecialPicker = memo(function SpecialPicker({ selected, onPick, ...available }: Record<SpecialId, boolean> & {
  selected: SpecialId | null;
  onPick: (id: SpecialId) => void;
}) {
  return (
    <View pointerEvents="box-none" style={s.column}>
      {specials.map(({ id, name, detail }) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityLabel={detail}
          accessibilityState={{ selected: selected === id, disabled: !available[id] }}
          disabled={!available[id]}
          onPress={() => onPick(id)}
          style={({ pressed }) => [s.chip, !available[id] && s.used, pressed && s.pressed]}
        >
          <SkinSurface kind={selected === id ? "button-gold" : "panel-cream"} corner={10} />
          <View><SpecialIcon id={id} /></View>
          <Text maxFontSizeMultiplier={1.1} style={s.name}>{available[id] ? name : "Used"}</Text>
        </Pressable>
      ))}
    </View>
  );
});

const s = StyleSheet.create({
  column: { position: "absolute", left: 10, top: 72, gap: 6 },
  chip: { width: 58, height: 52, alignItems: "center", justifyContent: "center" },
  name: { color: ink, fontSize: 11, lineHeight: 13, fontWeight: "900" },
  used: { opacity: 0.45 },
  pressed: { opacity: 0.74 },
});
