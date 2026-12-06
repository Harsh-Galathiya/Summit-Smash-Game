import { Image } from "@/components/game/game-image";
import { battleHudArt } from "@/game/podium/battle-art";
import { StyleSheet, View } from "react-native";

export function BattlePlate({ kind }: { kind: keyof typeof battleHudArt }) {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image source={battleHudArt[kind]} accessible={false} resizeMode="stretch" fadeDuration={0} style={s.art} />
  </View>;
}

const s = StyleSheet.create({ art: { width: "100%", height: "100%" } });
