import { Image } from "@/components/game/game-image";
import { StyleSheet, View, type ImageRequireSource } from "react-native";

// The wrapper gives percentage image dimensions a padding-free containing block.
export function ComponentSurface({ source }: { source: ImageRequireSource }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}><Image source={source} resizeMode="stretch" fadeDuration={0} accessible={false} style={{ width: "100%", height: "100%" }} /></View>;
}
