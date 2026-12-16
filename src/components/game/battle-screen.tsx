import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { Image } from "@/components/game/game-image";
import { AppState, BackHandler, Modal, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PodiumText as Text } from "./podium-text";
import { Badge, Screen } from "./podium-ui";
import { GamePopup, PopupAction, PopupActionRow, PopupFeatureCard, PopupStats, PopupViewport, popupRowAction } from "./game-popup";
import { BattleStage } from "./battle-stage";
import { SaveStatus } from "./save-status";
import { BattleHud } from "./battle-hud";
import { BattlePlate } from "./battle-plate";
import { battleCup, battlePauseCrest } from "@/game/podium/battle-art";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { SkinSurface } from "./skin-surface";
import { finalArt } from "@/game/podium/final-art";
import { useGameLayout } from "./use-game-layout";
import { Battle } from "@/game/podium/battle";
import { useProfile } from "@/game/podium/profile";
import { battleReward } from "@/game/podium/progression";
import { arenas, type HeroId } from "@/game/podium/catalog";

export default function BattleScreen() {
  const { storageReady } = useProfile();
  if (storageReady) return <PlayableBattle />;
  return <Screen title="Battle unavailable" onBack={() => router.dismissTo("/")}>
    <SaveStatus />
  </Screen>;
}

function PlayableBattle() {
  "use no memo";
  const { profile, finish, update } = useProfile();
  const { width } = useGameLayout();
  const [battle, setBattle] = useState(() => new Battle(profile.arena, profile.hero));
  const [stageVersion, setStageVersion] = useState(0);
  const [paused, setPaused] = useState(false);
  const result = battle.phase === 'ended';
  const [, refresh] = useState(0);
  const [reward, setReward] = useState({ coins: 0, gems: 0 });
  const flags = useRef({ paused: false, result: false });
  const latest = useRef({ profile, finish });
  useEffect(() => { latest.current = { profile, finish }; }, [profile, finish]);
  const pause = useCallback(() => {
    if (battle.phase === "ended") return;
    flags.current.paused = true;
    battle.setPaused(true);
    setPaused(true);
  }, [battle]);
  const resume = () => {
    if (AppState.currentState !== "active" || flags.current.result) return;
    flags.current.paused = false;
    battle.setPaused(false);
    setPaused(false);
  };
  useFocusEffect(useCallback(() => {
    // Focus never clears an explicit pause or the results screen.
    battle.setPaused(flags.current.paused || flags.current.result || AppState.currentState !== "active");
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (battle.phase === "ended") return false;
      pause(); return true;
    });
    return () => { subscription.remove(); battle.setPaused(true); };
  }, [battle, pause]));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", state => { if (state !== "active") pause(); });
    return () => subscription.remove();
  }, [pause]);
  const onState = useCallback(() => {
    refresh(n => n + 1);
    if (battle.phase === "ended" && !battle.resultSaved) {
      battle.markResultSaved();
      battle.setPaused(true);
      flags.current.result = true;
      const won = battle.winner === 0;
      setReward(battleReward(won, latest.current.profile.streak));
      latest.current.finish(won);
    }
  }, [battle]);
  const restart = () => {
    flags.current = { paused: false, result: false };
    setPaused(false); setReward({ coins: 0, gems: 0 });
    setStageVersion(version => version + 1);
    setBattle(new Battle(profile.arena, profile.hero));
  };
  const leave = () => { battle.setPaused(true); router.dismissTo("/"); };
  const opponent: HeroId = profile.hero === "chai" ? "rival" : "chai";
  const arena = arenas.find(a => a.id === profile.arena)!;
  const won = battle.winner === 0;
  const accuracy = battle.shots > 0 ? Math.round((battle.hits / battle.shots) * 100) : 0;
  const resultSubtitle = won
    ? profile.streak >= 3
      ? `Unstoppable · ${profile.streak} win streak!`
      : profile.streak === 2
        ? "2 wins in a row · 1 more for bonus diamonds!"
        : `Victory in ${arena.name}!`
    : "Good effort! Try aiming a little higher next round.";
  return <View style={s.root}>
    <BattleStage key={stageVersion} battle={battle} profile={profile} running={!paused && !result} onState={onState}
      onRetry={() => setStageVersion(version => version + 1)} onLeave={leave} />
    <SafeAreaView style={s.overlay} pointerEvents="box-none">
      <BattleHud
        width={width}
        player={profile.hero}
        opponent={opponent}
        playerHp={battle.hp[0]}
        cpuHp={battle.hp[1]}
        turn={battle.turn}
        arenaName={battle.phase === "intro" ? arena.name : undefined}
        wind={battle.wind}
        feedback={battle.feedbackTime > 0 ? battle.feedback : ""}
        onPause={pause}
      />
      <View pointerEvents="box-none" style={s.bottom}>
        {battle.canAim() ? <>
          {battle.shots === 0 ? <View pointerEvents="none" style={s.hint}>
            <BattlePlate kind="turn" />
            <Text style={s.hintText}>Pull back to aim. Release to throw.</Text>
          </View> : null}
          <View pointerEvents="box-none" style={s.controls}>
            <Adjust label="Angle" value={`${battle.angle}°`} onLess={() => battle.aim(battle.angle - 2, battle.power)} onMore={() => battle.aim(battle.angle + 2, battle.power)} />
            <Adjust label="Power" value={`${battle.power}%`} onLess={() => battle.aim(battle.angle, battle.power - 3)} onMore={() => battle.aim(battle.angle, battle.power + 3)} />
            <Pressable accessibilityRole="button" onPress={() => battle.fire()}
              style={({ pressed }) => [s.throwButton, pressed && s.pressed]}>
              <BattlePlate kind="throw" />
              <Image source={battleCup} accessible={false} resizeMode="contain" style={s.throwIcon} />
              <Text style={s.throwText}>Throw</Text>
            </Pressable>
          </View>
        </> : null}
      </View>
    </SafeAreaView>
    {paused || result ? (
      <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent supportedOrientations={["landscape-left", "landscape-right"]} onRequestClose={result ? leave : resume}>
        <PopupViewport dimmed>
          <GamePopup
            title={result ? won ? "Victory!" : "Match lost" : "Paused"}
            subtitle={result ? resultSubtitle : undefined}
            maxWidth={result ? 540 : 480}
            crest={<Image source={result ? finalArt[won ? "result-victory" : "result-good-game"] : battlePauseCrest} accessible={false} resizeMode="contain" style={s.popupCrest} />}
            actions={
              <>
                <PopupAction icon={result ? "replay" : undefined} onPress={result ? restart : resume}>{result ? "Play again" : "Resume"}</PopupAction>
                <PopupActionRow>
                  <PopupAction secondary style={popupRowAction} icon={result ? "arenas" : "replay"} onPress={result ? () => router.replace("/arenas") : restart}>{result ? "Change arena" : "Restart"}</PopupAction>
                  <PopupAction secondary style={popupRowAction} icon="home" onPress={leave}>Home</PopupAction>
                </PopupActionRow>
              </>
            }
          >
            {result ? (
              <>
                <PopupFeatureCard style={s.rewardCard}>
                  <Text style={s.rewardHeading}>{won ? "Loot earned" : "Consolation bonus"}</Text>
                  <View style={s.rewardLine}>
                    <View style={s.rewardPill}>
                      <Badge kind="coin" size={24} />
                      <Text style={s.reward}>+{reward.coins} coins</Text>
                    </View>
                    {reward.gems > 0 ? (
                      <View style={s.rewardPill}>
                        <Badge kind="gem" size={23} />
                        <Text style={s.reward}>+{reward.gems} diamonds</Text>
                      </View>
                    ) : null}
                  </View>
                  {won && reward.gems === 0 ? (
                    <Text style={s.streakHint}>Reach a 3-win streak to earn bonus diamonds!</Text>
                  ) : null}
                </PopupFeatureCard>
                <SaveStatus />
                <PopupStats stats={[["Throws", battle.shots], ["Hits", battle.hits], ["Accuracy", `${accuracy}%`], ["Damage", battle.damage]]} />
              </>
            ) : (
              <>
                <PopupFeatureCard style={s.pauseStatus}>
                  <View style={s.pauseTop}>
                    <View style={s.pauseArena}>
                      <Image source={cartoonArt["icon-arenas"]} accessible={false} resizeMode="contain" style={s.pauseArenaIcon} />
                      <Text numberOfLines={1} style={s.pauseArenaName}>{arena.name}</Text>
                    </View>
                    <Text style={s.pauseTurn}>Turn {battle.turnNumber + 1}</Text>
                  </View>
                  <View style={s.pauseBars}>
                    <View style={s.pauseBarCol}>
                      <View style={s.pauseBarLabels}>
                        <Text style={s.pausePlayerHp}>YOU</Text>
                        <Text style={s.pausePlayerHp}>{battle.hp[0]} HP</Text>
                      </View>
                      <View style={s.pauseTrack}>
                        <SkinSurface kind="progress-track" corner={4} />
                        <View style={[s.pauseFill, { transform: [{ scaleX: Math.max(0, Math.min(1, battle.hp[0] / 100)) }] }]}>
                          <SkinSurface kind="progress-fill" corner={3} />
                        </View>
                      </View>
                    </View>
                    <View style={s.pauseBarCol}>
                      <View style={s.pauseBarLabels}>
                        <Text style={s.pauseCpuHp}>CPU</Text>
                        <Text style={s.pauseCpuHp}>{battle.hp[1]} HP</Text>
                      </View>
                      <View style={s.pauseTrack}>
                        <SkinSurface kind="progress-track" corner={4} />
                        <View style={[s.pauseFill, { transform: [{ scaleX: Math.max(0, Math.min(1, battle.hp[1] / 100)) }] }]}>
                          <SkinSurface kind="progress-fill-red" corner={3} />
                        </View>
                      </View>
                    </View>
                  </View>
                </PopupFeatureCard>
                <View style={s.pauseToggles}>
                  <Pressable accessibilityRole="switch" accessibilityState={{ checked: profile.shake }} onPress={() => update({ shake: !profile.shake })} style={s.pauseToggle}>
                    <SkinSurface kind="panel-cream" corner={10} />
                    <Text style={s.pauseToggleLabel}>Shake</Text>
                    <Image source={cartoonArt[profile.shake ? "toggle-on" : "toggle-off"]} accessible={false} resizeMode="contain" style={s.pauseToggleImg} />
                  </Pressable>
                  <Pressable accessibilityRole="switch" accessibilityState={{ checked: profile.vibration }} onPress={() => update({ vibration: !profile.vibration })} style={s.pauseToggle}>
                    <SkinSurface kind="panel-cream" corner={10} />
                    <Text style={s.pauseToggleLabel}>Vibrate</Text>
                    <Image source={cartoonArt[profile.vibration ? "toggle-on" : "toggle-off"]} accessible={false} resizeMode="contain" style={s.pauseToggleImg} />
                  </Pressable>
                </View>
              </>
            )}
          </GamePopup>
        </PopupViewport>
      </Modal>
    ) : null}
  </View>;
}
function Adjust({ label, value, onLess, onMore }: { label: string; value: string; onLess: () => void; onMore: () => void }) {
  return <View style={s.adjust}>
    <BattlePlate kind="adjust" />
    <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} onPress={onLess}
      style={({ pressed }) => [s.adjustButton, pressed && s.pressed]}><Text style={s.symbol}>−</Text></Pressable>
    <View style={s.readout}>
      <Text style={s.adjustLabel}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label}`} onPress={onMore}
      style={({ pressed }) => [s.adjustButton, pressed && s.pressed]}><Text style={s.symbol}>+</Text></Pressable>
  </View>;
}
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#302039" }, overlay: { ...StyleSheet.absoluteFill, justifyContent: "space-between" },
  bottom: { paddingHorizontal: 6, paddingBottom: 8, alignItems: "center", gap: 5 },
  hint: { paddingHorizontal: 20, paddingTop: 5, paddingBottom: 7, maxWidth: "100%" },
  hintText: { color: "#fff0d2", fontSize: 12, fontWeight: "800", textAlign: "center" },
  controls: { flexDirection: "row", gap: 8, alignItems: "stretch", maxWidth: "100%" },
  adjust: { flexDirection: "row", alignItems: "center", minWidth: 0, flexShrink: 1, paddingHorizontal: 8 },
  adjustButton: { width: 48, minHeight: 52, alignItems: "center", justifyContent: "center" },
  readout: { alignItems: "center", minWidth: 31, justifyContent: "center", paddingTop: 4, paddingBottom: 2 },
  symbol: { color: "#4b2e42", fontSize: 22, fontWeight: "900" },
  adjustLabel: { fontSize: 10, color: "#795442" },
  value: { fontSize: 15, fontWeight: "900", color: "#4b2e42", fontVariant: ["tabular-nums"] },
  throwButton: { minHeight: 48, paddingHorizontal: 9, paddingBottom: 2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  throwIcon: { width: 19, height: 19 },
  throwText: { color: "#382136", fontSize: 14, fontWeight: "900" },
  pressed: { opacity: 0.74 },
  popupCrest: { width: 36, height: 36 },
  rewardCard: { alignItems: "center", paddingVertical: 8, gap: 4 },
  rewardHeading: { color: "#e6d4e6", fontSize: 11, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.6 },
  rewardLine: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 14 },
  rewardPill: { flexDirection: "row", alignItems: "center", gap: 5 },
  reward: { fontSize: 19, fontWeight: "900", color: "#ffdb87", fontVariant: ["tabular-nums"] },
  streakHint: { color: "#dfc8dc", fontSize: 11, fontWeight: "700", textAlign: "center" },
  pauseStatus: { gap: 8, paddingVertical: 10 },
  pauseTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  pauseArena: { flexDirection: "row", alignItems: "center", gap: 7, flexShrink: 1 },
  pauseArenaIcon: { width: 22, height: 22 },
  pauseArenaName: { color: "#fff0d2", fontSize: 15, fontWeight: "900" },
  pauseTurn: { color: "#ffdb87", fontSize: 12, fontWeight: "900", textTransform: "uppercase" },
  pauseBars: { flexDirection: "row", gap: 12 },
  pauseBarCol: { flex: 1, minWidth: 0, gap: 3 },
  pauseBarLabels: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pauseTrack: { height: 11, borderRadius: 5, overflow: "hidden" },
  pauseFill: { position: "absolute", left: 2, right: 2, top: 2, bottom: 2, transformOrigin: "left center" },
  pausePlayerHp: { color: "#b7efb2", fontSize: 11, fontWeight: "900", fontVariant: ["tabular-nums"] },
  pauseCpuHp: { color: "#ffb89f", fontSize: 11, fontWeight: "900", fontVariant: ["tabular-nums"] },
  pauseToggles: { flexDirection: "row", gap: 8 },
  pauseToggle: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 6 },
  pauseToggleLabel: { color: "#482b40", fontSize: 13, fontWeight: "900" },
  pauseToggleImg: { width: 44, height: 22 },
});
