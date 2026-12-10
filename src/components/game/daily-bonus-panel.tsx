import { Image } from "@/components/game/game-image";
import { StyleSheet, View } from "react-native";
import { mobileBadges } from "@/game/podium/mobile-art";
import { menuArt } from "@/game/podium/menu-art";
import { dailyRewards } from "@/game/podium/profile-data";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";
import { cartoonArt } from "@/game/podium/cartoon-art";

type TileState = "Today" | "Collected" | "Tomorrow" | "Upcoming";

function RewardTile({ index, state, compact, compactHeight }: { index: number; state: TileState; compact: boolean; compactHeight: boolean }) {
  const { coins, gems } = dailyRewards[index];
  const finale = index === dailyRewards.length - 1;
  const isToday = state === "Today";
  return (
    <View
      accessible
      accessibilityLabel={`Day ${index + 1}, ${coins} coins${gems ? ` and ${gems} diamonds` : ""}, ${state}`}
      style={[s.tile, compact && s.tileCompact, compactHeight && s.tileShort]}
    >
      <SkinSurface kind={isToday ? "panel-purple" : "panel-cream"} corner={10} />
      <View style={[s.dayBand, isToday && s.dayBandToday]}>
        <Text style={[s.day, isToday && s.dayToday]}>Day {index + 1}</Text>
      </View>
      <View style={[s.prize, state === "Collected" && s.collectedPrize]}>
        <Image accessible={false} source={finale ? menuArt.weeklyChest : mobileBadges.coin} resizeMode="contain" style={[finale ? s.chest : s.coin, compactHeight && s.shortIcon]} />
        <View style={s.amount}>
          <Text style={[s.reward, isToday && s.rewardToday]}>{coins}</Text>
          {gems ? (
            <>
              <Text style={[s.reward, isToday && s.rewardToday]}>+{gems}</Text>
              <Image accessible={false} source={mobileBadges.gem} resizeMode="contain" style={s.gem} />
            </>
          ) : null}
        </View>
      </View>
      <Text numberOfLines={1} style={[s.state, isToday && s.today, state === "Collected" && s.completed]}>
        {state === "Upcoming" ? (finale ? "Grand chest" : "") : state === "Collected" ? "Claimed" : state}
      </Text>
      {state === "Collected" ? <Image source={cartoonArt["icon-check"]} accessible={false} resizeMode="contain" style={s.checkIcon} /> : null}
    </View>
  );
}

export function DailyBonusPanel({ width, compactHeight = false, date, claimed, collected, next, ready }: {
  width: number; compactHeight?: boolean; date: Date; claimed: boolean; collected: number; next: number; ready: boolean;
}) {
  const narrow = width < 495;
  const compact = compactHeight || width < 630;
  const groups = narrow ? [[0, 1, 2, 3], [4, 5, 6]] : [[0, 1, 2, 3, 4, 5, 6]];
  const dateLabel = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const pct = Math.round((collected / dailyRewards.length) * 100);

  return (
    <View style={s.panel}>
      <View style={s.metaRow} accessibilityLiveRegion="polite">
        <View style={s.metaBadge}>
          <Text style={s.metaText}>{dateLabel}</Text>
        </View>
        <View style={s.progressWrap}>
          <View style={s.track}>
            <SkinSurface kind="progress-track" corner={4} />
            <View style={[s.fill, { transform: [{ scaleX: pct / 100 }] }]}>
              <SkinSurface kind="progress-fill" corner={3} />
            </View>
          </View>
        </View>
        <View style={s.metaBadge}>
          <Text style={s.metaText}>{collected}/{dailyRewards.length} Days</Text>
        </View>
      </View>
      <Text style={s.trackNote}>Come back daily for bigger loot — missed days never reset your progress.</Text>
      <View style={s.calendar}>
        {groups.map(group => (
          <View key={group[0]} style={s.row}>
            {group.map(index => (
              <RewardTile
                key={index}
                index={index}
                compact={compact}
                compactHeight={compactHeight}
                state={index < collected ? "Collected" : ready && index === next ? (claimed ? "Tomorrow" : "Today") : "Upcoming"}
              />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { gap: 7 },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaBadge: { backgroundColor: "#f1dfc0", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  metaText: { color: "#694638", fontSize: 11, fontWeight: "900", fontVariant: ["tabular-nums"] },
  progressWrap: { flex: 1 },
  track: { height: 10, borderRadius: 5, overflow: "hidden" },
  fill: { position: "absolute", left: 2, right: 2, top: 2, bottom: 2, transformOrigin: "left center" },
  trackNote: { color: "#795842", fontSize: 12, fontWeight: "800", textAlign: "center" },
  calendar: { gap: 6 },
  row: { flexDirection: "row", gap: 6 },
  tile: { flex: 1, minWidth: 0, minHeight: 98, padding: 7 },
  tileCompact: { minHeight: 74, padding: 6 },
  tileShort: { minHeight: 64, padding: 5 },
  dayBand: { alignItems: "center", paddingVertical: 2, borderRadius: 5, backgroundColor: "#c9822626" },
  dayBandToday: { backgroundColor: "#ffbe3633" },
  day: { color: "#40273c", fontSize: 11, lineHeight: 14, fontWeight: "900" },
  dayToday: { color: "#ffebb3" },
  prize: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  collectedPrize: { opacity: 0.72 },
  coin: { width: 24, height: 24 },
  chest: { width: 32, height: 25 },
  shortIcon: { height: 18 },
  amount: { flexDirection: "row", alignItems: "center", gap: 2 },
  gem: { width: 10, height: 10 },
  reward: { color: "#40273c", fontSize: 12, lineHeight: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },
  rewardToday: { color: "#fffaf0" },
  state: { color: "#604536", fontSize: 10, lineHeight: 13, minHeight: 13, textAlign: "center", fontWeight: "900" },
  today: { color: "#ffdb87" },
  completed: { color: "#35583d" },
  checkIcon: { position: "absolute", right: 5, top: 5, width: 14, height: 14 },
});
