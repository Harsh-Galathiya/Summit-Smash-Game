import { colors } from "@/game/podium/design-system";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Image } from "@/components/game/game-image";
import { PodiumText as Text } from "@/components/game/podium-text";
import { PopupScreen } from "@/components/game/popup-screen";
import { PopupAction, PopupActionRow, PopupFeatureCard, PopupStats, popupRowAction } from "@/components/game/game-popup";
import { Badge, Fighter } from "@/components/game/podium-ui";
import { arenas, heroes } from "@/game/podium/catalog";
import { useProfile } from "@/game/podium/profile";
import { outfits } from "@/game/podium/progression";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { SkinSurface } from "@/components/game/skin-surface";

export default function PlayerProfile() {
  const { profile } = useProfile();
  const fighter = heroes.find(item => item.id === profile.hero)!;
  const arena = arenas.find(item => item.id === profile.arena)!;
  const winRate = profile.battles > 0 ? Math.round((profile.wins / profile.battles) * 100) : 0;
  const unlockedCount = profile.ownedHeroes.length + profile.ownedOutfits.length;
  const totalCount = heroes.length + outfits.length;
  const collectionPct = Math.round((unlockedCount / totalCount) * 100);
  const stats = [
    ["Battles", profile.battles],
    ["Wins", profile.wins],
    ["Win rate", `${winRate}%`],
    ["Streak", profile.streak],
  ] as const;
  const close = () => router.canGoBack() ? router.back() : router.replace("/");

  return (
    <PopupScreen
      title="Player profile"
      maxWidth={520}
      onClose={close}
      actions={
        <PopupActionRow>
          <PopupAction secondary icon="fighters" style={popupRowAction} onPress={() => router.replace("/fighters?collection=1")}>Fighters</PopupAction>
          <PopupAction style={popupRowAction} onPress={close}>Done</PopupAction>
        </PopupActionRow>
      }
    >
      <PopupFeatureCard style={s.identity}>
        <View style={s.portrait}>
          <SkinSurface kind="tile-gold" />
          <Fighter hero={fighter.id} width={38} height={38} avatar />
        </View>
        <View style={s.copy}>
          <Text numberOfLines={1} style={s.fighter}>{fighter.name}</Text>
          <View style={s.arenaLine}>
            <Image source={cartoonArt["icon-arenas"]} accessible={false} resizeMode="contain" style={s.arenaIcon} />
            <Text numberOfLines={1} style={s.tag}>{arena.name}</Text>
          </View>
        </View>
        <View style={s.balances}>
          <View style={s.balanceItem}>
            <Badge kind="coin" size={18} />
            <Text style={s.balanceText}>{profile.coins.toLocaleString()}</Text>
          </View>
          <View style={s.balanceItem}>
            <Badge kind="gem" size={17} />
            <Text style={s.balanceText}>{profile.gems.toLocaleString()}</Text>
          </View>
        </View>
      </PopupFeatureCard>
      <PopupStats stats={stats} />
      <View style={s.collection}>
        <SkinSurface />
        <View style={s.collectionRow}>
          <Text style={s.collectionLabel}>Collection</Text>
          <Text style={s.collectionValue}>{profile.ownedHeroes.length}/{heroes.length} fighters · {profile.ownedOutfits.length}/{outfits.length} outfits</Text>
        </View>
        <View style={s.track}>
          <SkinSurface kind="progress-track" />
          <View style={[s.fill, { transform: [{ scaleX: collectionPct / 100 }] }]}>
            <SkinSurface kind="progress-fill" />
          </View>
        </View>
      </View>
    </PopupScreen>
  );
}

const s = StyleSheet.create({
  identity: { alignItems: "center", flexDirection: "row", gap: 10 },
  portrait: { width: 46, height: 46, alignItems: "center", justifyContent: "center", padding: 4 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  fighter: { color: colors.cream, fontSize: 18, lineHeight: 22, fontWeight: "900" },
  arenaLine: { flexDirection: "row", alignItems: "center", gap: 5 },
  arenaIcon: { width: 14, height: 14 },
  tag: { color: colors.lilac, fontSize: 12, lineHeight: 15, fontWeight: "700" },
  balances: { alignItems: "flex-end", gap: 2 },
  balanceItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  balanceText: { color: colors.gold, fontSize: 13, fontWeight: "900", fontVariant: ["tabular-nums"] },
  collection: { paddingHorizontal: 12, paddingVertical: 8, gap: 5 },
  collectionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  collectionLabel: { color: colors.ink, fontSize: 12, fontWeight: "900", textTransform: "uppercase" },
  collectionValue: { color: colors.muted, fontSize: 12, fontWeight: "800", fontVariant: ["tabular-nums"] },
  track: { height: 11, borderRadius: 5, overflow: "hidden" },
  fill: { position: "absolute", left: 2, right: 2, top: 2, bottom: 2, transformOrigin: "left center" },
});
