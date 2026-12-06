import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { Image } from "@/components/game/game-image";
import { Pressable, StyleSheet, View } from "react-native";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Button, Screen, UtilityButton } from "@/components/game/podium-ui";
import { SkinSurface } from "@/components/game/skin-surface";
import { arenas, type ArenaId } from "@/game/podium/catalog";
import { useProfile } from "@/game/podium/profile";


const pageSize = 3;
export default function ArenasScreen() {
  const { selection } = useLocalSearchParams<{ selection?: string }>();
  const { profile, update } = useProfile();
  const [chosen, setChosen] = useState<ArenaId>(profile.arena);
  const [page, setPage] = useState(() => Math.floor(arenas.findIndex(a => a.id === profile.arena) / pageSize));
  const count = Math.ceil(arenas.length / pageSize);
  const visibleArenas = arenas.slice(page * pageSize, (page + 1) * pageSize);
  const selected = arenas.find(a => a.id === chosen)!;
  const confirm = () => {
    update({ arena: chosen });
    if (selection) router.dismissTo("/");
    else router.replace("/battle");
  };
  return <Screen title="Choose your location" onBack={() => router.back()}>
    <View style={s.grid}>{visibleArenas.map(a => <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={`Preview ${a.name}`} accessibilityState={{ selected: chosen === a.id }} onPress={() => setChosen(a.id)} style={[s.card, chosen === a.id && s.selected]}>
      <View style={s.cardContent}><Image source={a.image} resizeMode="cover" style={s.image} />
      <View style={s.details}><Text style={s.name}>{a.name}</Text><Text style={s.detail}>{a.subtitle}</Text></View></View>
      <SkinSurface kind={chosen === a.id ? "location-selected" : "location-normal"} corner={18} />
      {chosen === a.id ? <View style={s.check}><Text style={s.checkText}>✓ Selected</Text></View> : null}
    </Pressable>)}
      {Array.from({ length: pageSize - visibleArenas.length }, (_, index) => (
        <View key={index} pointerEvents="none" style={s.card} />
      ))}
    </View>
    <View style={s.footer}>
      <UtilityButton icon="back" label="Previous locations" disabled={page === 0} onPress={() => setPage(p => p - 1)} />
      <Text style={s.page}>{page + 1} / {count}</Text>
      <UtilityButton icon="next" label="Next locations" disabled={page === count - 1} onPress={() => setPage(p => p + 1)} />
      <Button compact icon={selection ? "home" : "battle"} onPress={confirm} style={{ flex: 1 }}>{selection ? "Use" : "Play"} {selected.name}</Button>
    </View>
  </Screen>;
}
const s = StyleSheet.create({
  grid: { flex: 1, minHeight: 0, flexDirection: "row", gap: 12 },
  card: { flex: 1, minHeight: 0 },
  cardContent: { flex: 1, minHeight: 0, margin: 6, borderRadius: 12, overflow: "hidden", backgroundColor: "#fff0d2" },
  selected: { transform: [{ translateY: -1 }] },
  image: { width: "100%", flex: 1, minHeight: 0 }, details: { padding: 10, gap: 2 },
  name: { color: "#493044", fontSize: 16, lineHeight: 22, fontWeight: "900" }, detail: { color: "#795442", fontSize: 12, lineHeight: 16 },
  check: { position: "absolute", top: 8, left: 8, borderRadius: 8, backgroundColor: "#ffd16e", paddingHorizontal: 8, paddingVertical: 5 },
  checkText: { color: "#493044", fontSize: 11, fontWeight: "900" },
  footer: { flexDirection: "row", alignItems: "center", gap: 8 }, page: { color: "#fff0d2", fontSize: 13, minWidth: 36, textAlign: "center" },
});
