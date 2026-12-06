import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { PodiumText as Text } from "@/components/game/podium-text";
import { PopupScreen } from "@/components/game/popup-screen";
import { PopupStats } from "@/components/game/game-popup";
import { Fighter } from "@/components/game/podium-ui";
import { heroes } from "@/game/podium/catalog";
import { useProfile } from "@/game/podium/profile";

export default function PlayerProfile() {
  const { profile } = useProfile();
  const fighter = heroes.find(item => item.id === profile.hero)!;
  const stats = [["Battles", profile.battles], ["Wins", profile.wins], ["Win streak", profile.streak]] as const;
  return <PopupScreen title="Player profile" onClose={() => router.canGoBack() ? router.back() : router.replace("/")}>
    <View style={s.identity}>
      <View style={s.portrait}><Fighter hero={fighter.id} width={36} height={36} avatar /></View>
      <Text style={s.fighter}>{fighter.name}</Text>
    </View>
    <PopupStats stats={stats} />
    <Text style={s.label}>Progress is saved on this device.</Text>
  </PopupScreen>;
}

const s = StyleSheet.create({
  identity: { alignItems: "center", flexDirection: "row", gap: 9 },
  portrait: { backgroundColor: "#523957", borderRadius: 9, padding: 3 },
  fighter: { flex: 1, color: "#ffebb3", fontSize: 21, fontWeight: "900" },
  label: { color: "#f4d6b2", fontSize: 13, fontWeight: "700", textAlign: "center" },
});
