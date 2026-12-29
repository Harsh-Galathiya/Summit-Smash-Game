import { memo } from "react";
import { Image } from "@/components/game/game-image";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { cartoonSlices } from "@/game/podium/cartoon-art";
import { gameTheme } from "@/game/podium/design-system";

/** Stretchable frame: the four corners keep their shape and only the straight edges stretch. */
export const SkinSurface = memo(function SkinSurface({ kind = "panel-cream", corner = gameTheme.corners[kind] }: {
  kind?: keyof typeof cartoonSlices;
  corner?: number;
}) {
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    {cartoonSlices[kind].map((source, index) => {
      const row = Math.floor(index / 3), col = index % 3;
      const style: ViewStyle = {
        position: "absolute",
        ...(col === 0 ? { left: 0, width: corner } : col === 2 ? { right: 0, width: corner } : { left: corner - 1, right: corner - 1 }),
        ...(row === 0 ? { top: 0, height: corner } : row === 2 ? { bottom: 0, height: corner } : { top: corner - 1, bottom: corner - 1 }),
      };
      return <View key={index} style={style}><Image source={source} loading="eager" resizeMode="stretch" fadeDuration={0} accessible={false} style={s.fill} /></View>;
    })}
  </View>;
});

const s = StyleSheet.create({ fill: { width: "100%", height: "100%" } });
