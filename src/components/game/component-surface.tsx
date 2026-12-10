import { Image } from "@/components/game/game-image";
import { StyleSheet, View, type ImageRequireSource } from "react-native";

import { cartoonArt, cartoonSlices } from '@/game/podium/cartoon-art';
import { SkinSurface } from './skin-surface';
const scalable = new Map<ImageRequireSource, keyof typeof cartoonSlices>(
  (Object.keys(cartoonSlices) as (keyof typeof cartoonSlices)[]).map(key => [cartoonArt[key], key]),
);
// The wrapper gives percentage image dimensions a padding-free containing block.
export function ComponentSurface({ source, corner }: { source: ImageRequireSource; corner?: number }) {
  const skin = scalable.get(source);
  if (skin) return <SkinSurface kind={skin} corner={corner ?? (skin.startsWith('button') ? 18 : skin === 'utility' ? 16 : 20)} />;
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}><Image source={source} resizeMode="stretch" fadeDuration={0} accessible={false} style={{ width: "100%", height: "100%" }} /></View>;
}
