import { Image } from "@/components/game/game-image";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { cartoonSlices } from '@/game/podium/cartoon-art';
const skins = { ...cartoonSlices, 'location-normal':cartoonSlices['frame-card'], 'location-selected':cartoonSlices['frame-selected'] };

// PNG edges stretch only along their straight axis; corners never stretch.
export function SkinSurface({ kind = "panel-cream", corner = 20 }: {
  kind?: keyof typeof skins;
  corner?: number;
}) {
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    {skins[kind].map((source, index) => {
      const row = Math.floor(index / 3), col = index % 3;
      const style: ViewStyle = {
        position: "absolute",
        ...(col === 0 ? { left: 0, width: corner } : col === 2 ? { right: 0, width: corner } : { left: corner - 0.5, right: corner - 0.5 }),
        ...(row === 0 ? { top: 0, height: corner } : row === 2 ? { bottom: 0, height: corner } : { top: corner - 0.5, bottom: corner - 0.5 }),
      };
      return <View key={index} style={style}><Image source={source} loading="eager" resizeMode="stretch" fadeDuration={0} accessible={false} style={{ width: "100%", height: "100%" }} /></View>;
    })}
  </View>;
}
