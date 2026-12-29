import { colors } from "@/game/podium/design-system";
import { useEffect } from "react";
import { Image } from "@/components/game/game-image";
import { StyleSheet, View } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { dailyRewards } from "@/game/podium/profile-data";
import { PopIn } from "./pop-in";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";

type TileState = "Today" | "Collected" | "Tomorrow" | "Upcoming";

function DayTile({
  index,
  state,
  compact,
  onPress,
}: {
  index: number;
  state: TileState;
  compact: boolean;
  onPress?: () => void;
}) {
  const { coins, gems } = dailyRewards[index];
  const isToday = state === "Today";
  const isCollected = state === "Collected";
  const scale = useSharedValue(1);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion) return;
    if (isCollected) {
      scale.set(withSequence(withTiming(1.05, { duration: 110 }), withSpring(1, { damping: 14, stiffness: 260 })));
    }
  }, [isCollected, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const skin = isCollected ? "reward-claimed" : isToday ? "reward-today" : "panel-cream";
  const coinIcon = coins >= 400 ? cartoonArt["coin-stack"] : cartoonArt.coin;
  const statusText = isCollected ? "Claimed" : isToday ? "Tap to claim" : state === "Tomorrow" ? "Tomorrow" : "Locked";

  const content = (
    <Animated.View style={[s.tileInner, compact && s.tileInnerCompact, animatedStyle]}>
      <SkinSurface kind={skin} />
      <View style={[s.dayHeader, isToday && s.dayHeaderToday, isCollected && s.dayHeaderClaimed]}>
        <Text numberOfLines={1} style={[s.dayText, isToday && s.dayTextToday, isCollected && s.dayTextClaimed]}>
          DAY {index + 1}
        </Text>
        {isCollected ? (
          <Image source={cartoonArt["icon-check"]} accessible={false} resizeMode="contain" style={s.checkBadge} />
        ) : null}
      </View>

      <View style={[s.rewardRow, isCollected && s.claimedDim]}>
        <Image source={coinIcon} accessible={false} resizeMode="contain" style={[s.tileIcon, compact && s.tileIconCompact]} />
        <View style={[s.valueStack, compact && s.valueStackCompact]}>
          <Text numberOfLines={1} style={[s.coinValue, compact && s.coinValueCompact, isToday && s.coinValueToday]}>
            +{coins}
          </Text>
          {gems > 0 ? (
            <View style={s.gemChip}>
              <Image source={cartoonArt.diamond} accessible={false} resizeMode="contain" style={s.gemSmall} />
              <Text numberOfLines={1} style={s.gemText}>+{gems}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <Text numberOfLines={1} style={[s.tileStatus, isToday && s.statusToday, isCollected && s.statusClaimed]}>
        {statusText}
      </Text>
    </Animated.View>
  );

  if (isToday && onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Claim Day ${index + 1}, ${coins} coins${gems ? ` and ${gems} diamonds` : ""}`}
        onPress={onPress}
        style={({ pressed }) => [s.tileSlot, pressed && s.pressed]}
      >
        {content}
      </Pressable>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={`Day ${index + 1}, ${coins} coins${gems ? ` and ${gems} diamonds` : ""}, ${state}`}
      style={s.tileSlot}
    >
      {content}
    </View>
  );
}

function FinaleHeroCard({
  state,
  compact,
  wide,
  onPress,
}: {
  state: TileState;
  compact: boolean;
  wide: boolean;
  onPress?: () => void;
}) {
  const { coins, gems } = dailyRewards[6];
  const isToday = state === "Today";
  const isCollected = state === "Collected";
  const skin = isToday ? "reward-today" : isCollected ? "reward-claimed" : "reward-finale";
  const darkSurface = !isToday && !isCollected;
  const statusText = isCollected ? "Claimed!" : isToday ? "Tap to claim" : state === "Tomorrow" ? "Tomorrow" : "Grand Prize";

  const body = (
    <View style={[s.finaleInner, !wide && s.finaleWideRow, compact && s.finaleCompact]}>
      <SkinSurface kind={skin} />
      <View style={[s.finaleHeader, !wide && s.finaleHeaderInline]}>
        <View style={[s.finaleTag, isToday && s.finaleTagToday, isCollected && s.finaleTagClaimed]}>
          <Text numberOfLines={1} style={[s.finaleTagText, darkSurface && s.finaleTagTextDark]}>
            DAY 7 · GRAND CHEST
          </Text>
        </View>
        {isCollected ? (
          <Image source={cartoonArt["icon-check"]} accessible={false} resizeMode="contain" style={s.finaleCheck} />
        ) : null}
      </View>

      <View style={[s.finaleCenter, wide ? s.finaleCenterTall : s.finaleCenterRow, isCollected && s.claimedDim]}>
        <Image
          source={cartoonArt.chest}
          accessible={false}
          resizeMode="contain"
          style={[s.chestHero, compact && s.chestHeroCompact, !wide && s.chestHeroRow]}
        />
        <View style={[s.finalePrizes, !wide && s.finalePrizesRow]}>
          <View style={[s.prizePill, darkSurface && s.prizePillDark]}>
            <Image source={cartoonArt.coin} accessible={false} resizeMode="contain" style={s.pillIcon} />
            <Text style={[s.pillValue, darkSurface && s.pillValueDark]}>+{coins}</Text>
          </View>
          <View style={[s.prizePill, darkSurface && s.prizePillDark]}>
            <Image source={cartoonArt.diamond} accessible={false} resizeMode="contain" style={s.pillIcon} />
            <Text style={[s.pillValue, darkSurface && s.pillValueDark]}>+{gems}</Text>
          </View>
        </View>
      </View>

      <Text
        numberOfLines={1}
        style={[
          s.finaleStatus,
          darkSurface && s.finaleStatusDark,
          isToday && s.statusToday,
          isCollected && s.statusClaimed,
        ]}
      >
        {statusText}
      </Text>
    </View>
  );

  if (isToday && onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Claim Day 7 Grand Chest, ${coins} coins and ${gems} diamonds`}
        onPress={onPress}
        style={({ pressed }) => [wide ? s.finaleCol : s.finaleBanner, pressed && s.pressed]}
      >
        {body}
      </Pressable>
    );
  }

  return (
    <View
      accessible
      accessibilityLabel={`Day 7 Grand Chest, ${coins} coins and ${gems} diamonds, ${state}`}
      style={wide ? s.finaleCol : s.finaleBanner}
    >
      {body}
    </View>
  );
}

export function DailyBonusPanel({
  width,
  compactHeight = false,
  date,
  claimed,
  collected,
  next,
  ready,
  onClaim,
}: {
  width: number;
  compactHeight?: boolean;
  date: Date;
  claimed: boolean;
  collected: number;
  next: number;
  ready: boolean;
  onClaim?: () => void;
}) {
  const splitLayout = width >= 480;
  const compact = compactHeight || width < 640;
  const dateLabel = date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const pct = Math.max(0, Math.min(100, Math.round((collected / dailyRewards.length) * 100)));

  const tileState = (index: number): TileState =>
    index < collected ? "Collected" : ready && index === next ? (claimed ? "Tomorrow" : "Today") : "Upcoming";

  const canTapClaim = ready && !claimed ? onClaim : undefined;

  return (
    <View style={[s.panel, compact && s.panelCompact]}>
      <View style={s.metaBar} accessibilityLiveRegion="polite">
        <View style={s.metaPill}>
          <Text style={s.metaText}>{dateLabel}</Text>
        </View>
        <View style={s.progressWrap}>
          <View style={s.track}>
            <SkinSurface kind="progress-track" />
            {pct > 0 ? (
              <View style={[s.fill, { transform: [{ scaleX: pct / 100 }] }]}>
                <SkinSurface kind="progress-fill" />
              </View>
            ) : null}
          </View>
        </View>
        <View style={s.metaPill}>
          <Text style={s.metaText}>{collected}/{dailyRewards.length} Claimed</Text>
        </View>
      </View>

      <View style={[s.board, splitLayout && s.boardSplit]}>
        <View style={s.daysGrid}>
          {[
            [0, 1, 2],
            [3, 4, 5],
          ].map((row) => (
            <View key={row[0]} style={s.row}>
              {row.map((index) => (
                <PopIn key={index} order={index} style={s.tileSlot}>
                  <DayTile index={index} state={tileState(index)} compact={compact} onPress={canTapClaim} />
                </PopIn>
              ))}
            </View>
          ))}
        </View>

        <FinaleHeroCard
          state={tileState(6)}
          compact={compact}
          wide={splitLayout}
          onPress={canTapClaim}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  panel: { flex: 1, minHeight: 0, gap: 10 },
  panelCompact: { gap: 7 },
  metaBar: { flexDirection: "row", alignItems: "center", gap: 8 },
  metaPill: {
    backgroundColor: "#f3e1be",
    borderWidth: 1,
    borderColor: "#d19d5a",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 8,
  },
  metaText: { color: "#4e2e3d", fontSize: 12, fontWeight: "900", fontVariant: ["tabular-nums"] },
  progressWrap: { flex: 1 },
  track: { height: 12, borderRadius: 6, overflow: "hidden" },
  fill: { position: "absolute", left: 2, right: 2, top: 2, bottom: 2, transformOrigin: "left center" },

  board: { flex: 1, minHeight: 0, gap: 8 },
  boardSplit: { flexDirection: "row", alignItems: "stretch", gap: 10 },
  daysGrid: { flex: 3.1, minHeight: 0, gap: 8 },
  row: { flex: 1, minHeight: 0, flexDirection: "row", gap: 8 },
  tileSlot: { flex: 1, minWidth: 0, minHeight: 0 },
  tileInner: {
    flex: 1,
    minHeight: 72,
    paddingHorizontal: 10,
    paddingTop: 7,
    paddingBottom: 9,
    justifyContent: "space-between",
    gap: 2,
  },
  tileInnerCompact: { minHeight: 62, paddingHorizontal: 9, paddingTop: 5, paddingBottom: 6, gap: 0 },
  dayHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#c9822624",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  dayHeaderToday: { backgroundColor: "#e68e1a36" },
  dayHeaderClaimed: { backgroundColor: "#507c4924" },
  dayText: { color: "#5f3b32", fontSize: 12, lineHeight: 15, fontWeight: "900", letterSpacing: 0.3 },
  dayTextToday: { color: "#8c3d08" },
  dayTextClaimed: { color: "#2d5537" },
  checkBadge: { width: 14, height: 14 },

  rewardRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  claimedDim: { opacity: 0.78 },
  tileIcon: { width: 54, height: 54 },
  tileIconCompact: { width: 26, height: 26 },
  valueStack: { alignItems: "flex-start" },
  valueStackCompact: { flexDirection: "row", alignItems: "center", gap: 6 },
  coinValue: { color: colors.ink, fontSize: 22, lineHeight: 26, fontWeight: "900", fontVariant: ["tabular-nums"] },
  coinValueCompact: { fontSize: 14, lineHeight: 16 },
  coinValueToday: { color: "#682908" },
  gemChip: { flexDirection: "row", alignItems: "center", gap: 2 },
  gemSmall: { width: 14, height: 14 },
  gemText: { color: "#762ea8", fontSize: 12, lineHeight: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },

  tileStatus: { color: colors.muted, fontSize: 12, lineHeight: 15, fontWeight: "900", textAlign: "center" },
  statusToday: { color: "#9c400a" },
  statusClaimed: { color: "#2d5537" },

  finaleCol: { flex: 1.35, minWidth: 160, minHeight: 0 },
  finaleBanner: { width: "100%" },
  finaleInner: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 11,
    justifyContent: "space-between",
    alignItems: "center",
    gap: 4,
  },
  finaleCompact: { paddingHorizontal: 10, paddingTop: 8, paddingBottom: 9, gap: 3 },
  finaleWideRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 8 },
  finaleHeader: { flexDirection: "row", alignItems: "center", gap: 4 },
  finaleHeaderInline: { flexShrink: 1 },
  finaleTag: {
    backgroundColor: "#ffd16e29",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  finaleTagToday: { backgroundColor: "#e68e1a36" },
  finaleTagClaimed: { backgroundColor: "#507c4924" },
  finaleTagText: { color: "#5f3b32", fontSize: 12, lineHeight: 15, fontWeight: "900", letterSpacing: 0.3 },
  finaleTagTextDark: { color: colors.gold },
  finaleCheck: { width: 16, height: 16 },

  finaleCenter: { alignItems: "center", justifyContent: "center", gap: 6 },
  finaleCenterTall: { flex: 1, minHeight: 0 },
  finaleCenterRow: { flexDirection: "row", gap: 10 },
  chestHero: { flex: 1, minHeight: 0, width: 150, maxHeight: 140 },
  chestHeroCompact: { width: 92, maxHeight: 84 },
  chestHeroRow: { flex: 0, width: 48, height: 42 },

  finalePrizes: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 5 },
  finalePrizesRow: { flexWrap: "nowrap" },
  prizePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ffffff99",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  prizePillDark: { backgroundColor: "#251137b8", borderWidth: 1, borderColor: "#f3be4e66" },
  pillIcon: { width: 15, height: 15 },
  pillValue: { color: colors.ink, fontSize: 13, lineHeight: 16, fontWeight: "900", fontVariant: ["tabular-nums"] },
  pillValueDark: { color: colors.cream },

  finaleStatus: { color: colors.muted, fontSize: 12, lineHeight: 15, fontWeight: "900", textAlign: "center" },
  finaleStatusDark: { color: colors.gold },
  pressed: { transform: [{ scale: 0.97 }], opacity: 0.9 },
});
