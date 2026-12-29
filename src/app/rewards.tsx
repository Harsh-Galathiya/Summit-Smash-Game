import { colors } from "@/game/podium/design-system";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { DailyBonusPanel } from "@/components/game/daily-bonus-panel";
import { Image } from "@/components/game/game-image";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Button, Screen } from "@/components/game/podium-ui";
import { SaveStatus } from "@/components/game/save-status";
import { SkinSurface } from "@/components/game/skin-surface";
import { useGameLayout } from "@/components/game/use-game-layout";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { localDay, useProfile } from "@/game/podium/profile";
import { dailyBonusView } from "@/game/podium/profile-data";

function WalletPill({ kind, value }: { kind: "coin" | "gem"; value: number }) {
  const icon = kind === "coin" ? cartoonArt.coin : cartoonArt.diamond;
  return (
    <View accessible accessibilityLabel={`${value.toLocaleString()} ${kind === "coin" ? "coins" : "diamonds"}`} style={s.walletPill}>
      <SkinSurface kind="wallet" />
      <Image source={icon} accessible={false} resizeMode="contain" style={s.walletIcon} />
      <Text numberOfLines={1} style={s.walletValue}>{value.toLocaleString()}</Text>
    </View>
  );
}

export default function RewardsScreen() {
  const { profile, rewardDate, storageReady: ready, claim } = useProfile();
  const { width, height } = useGameLayout();
  const { claimed, collected, next, reward } = dailyBonusView(profile, localDay(rewardDate));
  const compact = height < 430;
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));
  const action = !ready
    ? "Save unavailable"
    : claimed
      ? "Back to lobby"
      : `Claim +${reward.coins} coins${reward.gems ? ` & +${reward.gems} diamonds` : ""}`;

  return (
    <Screen title="Daily Gift" onBack={close} scrimColor="#1e1229a0">
      <View style={[s.page, compact && s.pageCompact]}>
        <View style={s.topRow}>
          <View style={s.noteBanner}>
            <Image source={cartoonArt.gift} accessible={false} resizeMode="contain" style={s.noteGift} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={s.noteText}>
              {claimed
                ? "Today's reward is claimed — come back tomorrow!"
                : "Missed days keep your place. Tap today's card or Claim below."}
            </Text>
          </View>
          <View style={s.walletRow}>
            <WalletPill kind="coin" value={profile.coins} />
            <WalletPill kind="gem" value={profile.gems} />
          </View>
        </View>

        <SaveStatus />

        <View style={s.boardWrap}>
          <DailyBonusPanel
            width={Math.min(1080, width - 32)}
            compactHeight={compact}
            date={rewardDate}
            claimed={claimed}
            collected={collected}
            next={next}
            ready={ready}
            onClaim={claim}
          />
        </View>

        <View style={s.footer}>
          <Button
            compact={compact}
            tone={claimed ? "gold" : "green"}
            icon={ready && !claimed ? "gift" : "home"}
            disabled={!ready}
            onPress={claimed ? close : claim}
            style={s.cta}
          >
            {action}
          </Button>
        </View>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  page: {
    flex: 1,
    minHeight: 0,
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
    justifyContent: "center",
    gap: 10,
  },
  pageCompact: { gap: 6 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  noteBanner: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#2d1a3ecc",
    borderWidth: 1,
    borderColor: "#8f629488",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  noteGift: { width: 22, height: 22 },
  noteText: { flex: 1, color: colors.cream, fontSize: 13, fontWeight: "800" },
  walletRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  walletPill: {
    minWidth: 86,
    height: 36,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  walletIcon: { width: 18, height: 18 },
  walletValue: { color: colors.cream, fontSize: 13, fontWeight: "900", fontVariant: ["tabular-nums"] },
  boardWrap: { flex: 1, minHeight: 0, maxHeight: 440 },
  footer: { alignItems: "center" },
  cta: { minWidth: 260, width: "54%", maxWidth: 420 },
});
