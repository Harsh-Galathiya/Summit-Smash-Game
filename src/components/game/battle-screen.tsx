import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { Image } from "@/components/game/game-image";
import { AppState, BackHandler, Modal, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PodiumText as Text } from "./podium-text";
import { Badge, Screen } from "./podium-ui";
import { GamePopup, PopupAction, PopupActionRow, PopupStats, PopupViewport, popupRowAction } from "./game-popup";
import { BattleStage } from "./battle-stage";
import { SaveStatus } from "./save-status";
import { BattleHud } from "./battle-hud";
import { BattlePlate } from "./battle-plate";
import { battleCup, battlePauseCrest } from "@/game/podium/battle-art";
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
  const { profile, finish } = useProfile();
  const { width } = useGameLayout();
  const [battle, setBattle] = useState(() => new Battle(profile.arena));
  const [stageVersion, setStageVersion] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState(false);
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
      setResult(true);
    }
  }, [battle]);
  const restart = () => {
    flags.current = { paused: false, result: false };
    setPaused(false); setResult(false); setReward({ coins: 0, gems: 0 });
    setStageVersion(version => version + 1);
    setBattle(new Battle(profile.arena));
  };
  const leave = () => { battle.setPaused(true); router.dismissTo("/"); };
  const opponent: HeroId = profile.hero === "chai" ? "rival" : "chai";
  const arena = arenas.find(a => a.id === profile.arena)!;
  const won = battle.winner === 0;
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
            maxWidth={result ? 540 : 490}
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
                <View style={s.rewardLine}>
                  <Badge kind="coin" size={21} /><Text style={s.reward}>+{reward.coins} coins</Text>
                  {reward.gems > 0 ? <><Badge kind="gem" size={20} /><Text style={s.reward}>+{reward.gems} gems</Text></> : null}
                </View>
                <SaveStatus />
                <PopupStats stats={[["Throws", battle.shots], ["Hits", battle.hits], ["Damage", battle.damage]]} />
              </>
            ) : null}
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
  controls: { flexDirection: "row", gap: 5, alignItems: "stretch", maxWidth: "100%" },
  adjust: { flexDirection: "row", alignItems: "center", minWidth: 0, flexShrink: 1 },
  adjustButton: { width: 44, minHeight: 48, alignItems: "center", justifyContent: "center" },
  readout: { alignItems: "center", minWidth: 31, justifyContent: "center", paddingBottom: 2 },
  symbol: { color: "#4b2e42", fontSize: 22, fontWeight: "900" },
  adjustLabel: { fontSize: 10, color: "#795442" },
  value: { fontSize: 15, fontWeight: "900", color: "#4b2e42", fontVariant: ["tabular-nums"] },
  throwButton: { minHeight: 48, paddingHorizontal: 9, paddingBottom: 2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4 },
  throwIcon: { width: 19, height: 19 },
  throwText: { color: "#382136", fontSize: 14, fontWeight: "900" },
  pressed: { opacity: 0.74 },
  popupCrest: { width: 53, height: 38 },
  rewardLine: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 5 },
  reward: { fontSize: 17, fontWeight: "900", color: "#ffebb3" },
});


