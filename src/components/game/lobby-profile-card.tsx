import { menuArt } from "@/game/podium/menu-art";
import { ComponentSurface } from "./component-surface";
import { Image } from "@/components/game/game-image";
import { Pressable, StyleSheet, View } from "react-native";
import { battleAvatars } from "@/game/podium/battle-art";
import type { HeroId } from "@/game/podium/catalog";
import { PodiumText as Text } from "./podium-text";

export function LobbyProfileCard({ hero, wins, onPress }: { hero: HeroId; wins: number; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel="Open player profile" onPress={onPress} style={({ pressed }) => [s.card, pressed && s.pressed]}>
    <ComponentSurface source={menuArt.profile} corner={12} />
    <View style={s.content}>
      <Image source={battleAvatars[hero]} accessible={false} resizeMode="contain" fadeDuration={0} style={s.avatar} />
      <View style={s.copy}>
        <Text style={s.title} numberOfLines={1}>Profile</Text>
        <Text style={s.detail} numberOfLines={1}>{wins.toLocaleString()} {wins === 1 ? "win" : "wins"}</Text>
      </View>
    </View>
  </Pressable>;
}

const s = StyleSheet.create({
  card: { width: 158, minHeight: 50 },
  content: { flex: 1, zIndex: 1, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 5, gap: 10 },
  avatar: { width: 25, height: 27 },
  copy: { flex: 1, minWidth: 0 },
  title: { color: "#40273c", fontSize: 16, fontWeight: "900", lineHeight: 18 },
  detail: { color: "#694638", fontSize: 11, fontWeight: "800", lineHeight: 13 },
  pressed: { transform: [{ translateY: 2 }], opacity: .88 },
});

