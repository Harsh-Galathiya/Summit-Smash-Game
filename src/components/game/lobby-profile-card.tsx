import { Image } from "@/components/game/game-image";
import { StyleSheet, View } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import { battleAvatars } from "@/game/podium/battle-art";
import type { HeroId } from "@/game/podium/catalog";
import { rankFor } from "@/game/podium/ranks";
import { SkinSurface } from "./skin-surface";
import { PodiumText as Text } from "./podium-text";

export function LobbyProfileCard({ hero, wins, onPress }: { hero: HeroId; wins: number; onPress: () => void }) {
  const rank = rankFor(wins);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Open player profile. Level ${rank.level}, ${rank.title}${rank.toNext ? `, ${rank.toNext} more wins to level up` : ""}`} onPress={onPress} style={({ pressed }) => [s.card, pressed && s.pressed]}>
    <SkinSurface kind="panel-cream" corner={12} />
    <View style={s.content}>
      <View>
        <Image source={battleAvatars[hero]} accessible={false} resizeMode="contain" fadeDuration={0} style={s.avatar} />
        <View style={s.level}><Text style={s.levelText}>{rank.level}</Text></View>
      </View>
      <View style={s.copy}>
        <Text style={s.title} numberOfLines={1}>{rank.title}</Text>
        <View style={s.track}>
          <SkinSurface kind="progress-track" corner={4} />
          {rank.progress > 0 ? <View style={[s.fill, { width: `${Math.max(12, rank.progress * 100)}%` }]}><SkinSurface kind="progress-fill" corner={3} /></View> : null}
        </View>
        <Text style={s.detail} numberOfLines={1}>{rank.toNext ? `${rank.toNext} ${rank.toNext === 1 ? "win" : "wins"} to level ${rank.level + 1}` : `${wins.toLocaleString()} wins`}</Text>
      </View>
    </View>
  </Pressable>;
}

const s = StyleSheet.create({
  card: { width: 172, minHeight: 52 },
  content: { flex: 1, zIndex: 1, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 5, gap: 12 },
  avatar: { width: 32, height: 34 },
  level: { position: "absolute", right: -8, bottom: -3, minWidth: 17, height: 17, borderRadius: 9, borderWidth: 1.5, borderColor: "#fff3dc", backgroundColor: "#7a3fb0", alignItems: "center", justifyContent: "center" },
  levelText: { color: "#ffffff", fontSize: 10, lineHeight: 13, fontWeight: "900" },
  track: { height: 8, marginVertical: 1 },
  fill: { height: "100%" },
  copy: { flex: 1, minWidth: 0 },
  title: { color: "#40273c", fontSize: 14, fontWeight: "900", lineHeight: 16 },
  detail: { color: "#694638", fontSize: 10, fontWeight: "800", lineHeight: 12 },
  pressed: { transform: [{ translateY: 2 }], opacity: .88 },
});

