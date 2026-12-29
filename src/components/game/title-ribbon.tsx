import { memo } from "react";
import { StyleSheet, View } from "react-native";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { Image } from "./game-image";

// Drawn sizes of the pieces for a ribbon 48 high.
const height = 48, left = 70, right = 78, crown = { width: 125, height: 82 };

/** Purple title ribbon. Only the plain parts of the band stretch, never the tails or the crown. */
export const TitleRibbon = memo(function TitleRibbon({ size, crowned = false }: { size: number; crowned?: boolean }) {
  const scale = size / height;
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    <View style={[s.piece, { left: left * scale - 1, right: right * scale - 1, height: size }]}><Art name="ribbon-band" /></View>
    <View style={[s.piece, { left: 0, width: left * scale, height: size }]}><Art name="ribbon-left" /></View>
    <View style={[s.piece, { right: 0, width: right * scale, height: size }]}><Art name="ribbon-right" /></View>
    {crowned ? <View style={[s.piece, { left: "50%", marginLeft: -crown.width * scale / 2, width: crown.width * scale, height: crown.height * scale }]}><Art name="ribbon-crown" /></View> : null}
  </View>;
});

function Art({ name }: { name: "ribbon-band" | "ribbon-left" | "ribbon-right" | "ribbon-crown" }) {
  return <Image source={cartoonArt[name]} loading="eager" resizeMode="stretch" fadeDuration={0} accessible={false} style={s.fill} />;
}

const s = StyleSheet.create({ piece: { position: "absolute", bottom: 0 }, fill: { width: "100%", height: "100%" } });
