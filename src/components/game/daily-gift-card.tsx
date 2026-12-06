import { menuArt } from "@/game/podium/menu-art";
import { ComponentSurface } from "./component-surface";
import { Pressable, StyleSheet, View } from "react-native";
import { LobbyGlyph } from "./lobby-artwork";
import { PodiumText as Text } from "./podium-text";

export function DailyGiftCard({ claimed, coins, gems, onPress }: { claimed: boolean; coins: number; gems: number; onPress: () => void }) {
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={claimed ? "Daily gift, claimed today" : `Daily gift, ${coins} coins${gems ? ` and ${gems} diamonds` : ""}`}
    onPress={onPress}
    style={({ pressed }) => [s.card, pressed && s.pressed]}
  >
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, claimed && s.claimedArt]}><ComponentSurface source={menuArt.gift} /></View>
    <View pointerEvents="none" style={s.artSpace} />
    <View style={s.copy}>
      <Text style={s.title}>Daily gift</Text>
      <Text style={[s.reward, claimed && s.rewardClaimed]}>{claimed ? "Claimed today" : `+${coins} coins${gems ? ` · ${gems} diamonds` : ""}`}</Text>
    </View>
    <View style={s.indicator}><LobbyGlyph name={claimed ? "check" : "chevron"} color={claimed ? "#305d48" : "#694638"} size={14} /></View>
  </Pressable>;
}

const s = StyleSheet.create({
  card: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 3, paddingBottom: 2, paddingRight: 10 },
  artSpace: { width: "30%" },
  claimedArt: { opacity: .89 },
  copy: { flex: 1, minWidth: 0, zIndex: 1 },
  title: { color: "#40273c", fontSize: 16, lineHeight: 18, fontWeight: "900" },
  reward: { color: "#694638", fontSize: 12, lineHeight: 15, fontWeight: "800" },
  rewardClaimed: { color: "#305d48" },
  indicator: { zIndex: 1 },
  pressed: { opacity: .85, transform: [{ translateY: 2 }] },
});

