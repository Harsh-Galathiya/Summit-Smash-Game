import { Image } from "@/components/game/game-image";
import { StyleSheet, View } from "react-native";
import { mobileBadges } from "@/game/podium/mobile-art";
import { menuArt } from "@/game/podium/menu-art";
import { dailyRewards } from "@/game/podium/profile-data";
import { PodiumText as Text } from "./podium-text";

type TileState = "Today" | "Collected" | "Tomorrow" | "Upcoming";

function RewardTile({ index, state, compact, compactHeight }: { index: number; state: TileState; compact: boolean; compactHeight: boolean }) {
  const { coins, gems } = dailyRewards[index];
  const finale = index === dailyRewards.length - 1;
  return <View accessible accessibilityLabel={`Reward ${index + 1}, ${coins} coins${gems ? ` and ${gems} diamonds` : ""}, ${state}`}
    style={[s.tile, compact && s.tileCompact, compactHeight && s.tileShort, finale && s.finale, state === "Today" && s.active, state === "Collected" && s.collected]}>
    <View style={s.dayBand}><Text style={s.day}>Reward {index + 1}</Text></View>
    <View style={s.prize}>
      <Image accessible={false} source={finale ? menuArt.weeklyChest : mobileBadges.coin} resizeMode="contain" style={[finale ? s.chest : s.coin, compactHeight && s.shortIcon]} />
      <View style={s.amount}>
        <Text style={s.reward}>{coins}</Text>
        {gems ? <><Text style={s.reward}>+{gems}</Text><Image accessible={false} source={mobileBadges.gem} resizeMode="contain" style={s.gem} /></> : null}
      </View>
    </View>
    <Text numberOfLines={1} style={[s.state, state === "Today" && s.today, state === "Collected" && s.completed]}>
      {state === "Upcoming" ? (finale ? "Grand chest" : "") : state}
    </Text>
  </View>;
}

export function DailyBonusPanel({ width, compactHeight = false, date, claimed, collected, next, ready }: {
  width: number; compactHeight?: boolean; date: Date; claimed: boolean; collected: number; next: number; ready: boolean;
}) {
  const narrow = width < 495;
  const compact = compactHeight || width < 630;
  const groups = narrow ? [[0, 1, 2, 3], [4, 5, 6]] : [[0, 1, 2, 3, 4, 5, 6]];
  const dateLabel = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });

  return <View style={s.panel}>
    <View style={s.meta} accessibilityLiveRegion="polite">
      <Text style={s.metaText}>{dateLabel}</Text>
      <Text style={s.metaText}>{collected}/{dailyRewards.length} collected</Text>
    </View>
    <Text style={s.trackNote}>Claim once a day. Missed days keep your place.</Text>
    <View style={s.calendar}>
      {groups.map(group => <View key={group[0]} style={s.row}>
        {group.map(index => <RewardTile key={index} index={index} compact={compact} compactHeight={compactHeight}
          state={index < collected ? "Collected" : ready && index === next ? (claimed ? "Tomorrow" : "Today") : "Upcoming"} />)}
      </View>)}
    </View>
  </View>;
}

const s = StyleSheet.create({
  panel: { gap: 8 },
  meta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 5 },
  metaText: { color: "#694638", fontSize: 11, fontWeight: "900", backgroundColor: "#f1dfc0", paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  trackNote: { color: "#f4d6b2", fontSize: 12, fontWeight: "800" },
  calendar: { gap: 5 },
  row: { flexDirection: "row", gap: 5 },
  tile: { flex: 1, minWidth: 0, minHeight: 100, borderRadius: 8, borderWidth: 1, borderBottomWidth: 3, borderColor: "#c19363", backgroundColor: "#fff3d9", overflow: "hidden" },
  tileCompact: { minHeight: 75 },
  tileShort: { minHeight: 63 },
  finale: { backgroundColor: "#ffe7aa", borderColor: "#aa6833" },
  active: { backgroundColor: "#fff0bf", borderColor: "#a35319" },
  collected: { backgroundColor: "#e6edce", borderColor: "#7c9065" },
  dayBand: { alignItems: "center", paddingVertical: 1, backgroundColor: "#c9822626" },
  day: { color: "#40273c", fontSize: 12, lineHeight: 15, fontWeight: "900" },
  prize: { flex: 1, alignItems: "center", justifyContent: "center", gap: 1 },
  coin: { width: 22, height: 22 },
  chest: { width: 31, height: 24 },
  shortIcon: { height: 17 },
  amount: { flexDirection: "row", alignItems: "center", gap: 2 },
  gem: { width: 10, height: 10 },
  reward: { color: "#40273c", fontSize: 12, lineHeight: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },
  state: { color: "#604536", fontSize: 10, lineHeight: 13, minHeight: 13, textAlign: "center", fontWeight: "800" },
  today: { color: "#91420f" },
  completed: { color: "#35583d" },
});

