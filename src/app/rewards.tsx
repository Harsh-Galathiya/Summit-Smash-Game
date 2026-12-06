import { router } from "expo-router";
import { DailyBonusPanel } from "@/components/game/daily-bonus-panel";
import { PopupAction } from "@/components/game/game-popup";
import { SaveStatus } from "@/components/game/save-status";
import { PopupScreen } from "@/components/game/popup-screen";
import { useGameLayout } from "@/components/game/use-game-layout";
import { localDay, useProfile } from "@/game/podium/profile";
import { dailyBonusView } from "@/game/podium/profile-data";

export default function RewardsScreen() {
  const { profile, rewardDate, storageReady: ready, claim } = useProfile();
  const { width, height } = useGameLayout();
  const { claimed, collected, next, reward } = dailyBonusView(profile, localDay(rewardDate));
  const close = () => router.canGoBack() ? router.back() : router.replace("/");
  const action = !ready ? "Save unavailable" : claimed ? "Done" : `Claim ${reward.coins} coins${reward.gems ? ` + ${reward.gems} diamonds` : ""}`;

  return (
    <PopupScreen title="Daily bonus" onClose={close} maxWidth={760} actions={
      <PopupAction tone={claimed ? "gold" : "green"} icon={ready && !claimed ? "gift" : undefined} disabled={!ready} onPress={claimed ? close : claim}>{action}</PopupAction>
    }>
      <SaveStatus />
      <DailyBonusPanel width={Math.min(760, width - 24) * 0.7} compactHeight={height < 390} date={rewardDate} claimed={claimed} collected={collected} next={next} ready={ready} />
    </PopupScreen>
  );
}
