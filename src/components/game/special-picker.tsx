import { colors } from "@/game/podium/design-system";
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import { Image } from "@/components/game/game-image";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { specials, type SpecialId } from "@/game/podium/specials";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";

export function SpecialIcon({ id, size = 34 }: { id: SpecialId; size?: number }) {
  return <Image source={cartoonArt[`special-${id}`]} accessible={false} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }} />;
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
          <SkinSurface kind={selected === id ? "button-gold" : "panel-cream"} />
          <SpecialIcon id={id} size={30} />
          <Text maxFontSizeMultiplier={1.1} style={s.name}>{available[id] ? name : "Used"}</Text>
        </Pressable>
      ))}
    </View>
  );
});

const s = StyleSheet.create({
  column: { position: "absolute", left: 10, top: 72, gap: 6 },
  chip: { width: 64, height: 60, alignItems: "center", justifyContent: "center", paddingBottom: 2 },
  name: { color: colors.ink, fontSize: 12, lineHeight: 15, fontWeight: "900" },
  used: { opacity: 0.45 },
  pressed: { opacity: 0.74 },
});
