import { colors } from "@/game/podium/design-system";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Image } from "@/components/game/game-image";
import { AppState, BackHandler, StyleSheet, View } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import { SafeAreaView } from "react-native-safe-area-context";
import { PodiumText as Text } from "./podium-text";
import { Badge, Screen } from "./podium-ui";
import { GamePopup, PopupAction, PopupActionRow, PopupFeatureCard, PopupStats, PopupViewport, popupRowAction } from "./game-popup";
import { GameOverlay } from "./game-overlay";
import { BattleStage } from "./battle-stage";
import { SaveStatus } from "./save-status";
import { BattleHud } from "./battle-hud";
import { outOfSight, SpecialPicker } from "./special-picker";
import { powers } from "@/game/podium/powers";
import { specials, type ThrowId } from "@/game/podium/specials";
import { BattlePlate } from "./battle-plate";
import { battleAvatars, battlePauseCrest } from "@/game/podium/battle-art";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { SkinSurface } from "./skin-surface";
import { useGameLayout } from "./use-game-layout";
import { Battle } from "@/game/podium/battle";
import { useProfile } from "@/game/podium/profile";
import { challengeFor, levelNews } from "@/game/podium/challenge";
import { rankFor } from "@/game/podium/ranks";
import { battleReward } from "@/game/podium/progression";
import { arenas, friendFighters, heroName, rivalFor } from "@/game/podium/catalog";
import { speak } from "@/game/podium/sound";
import { matchAwards } from "@/game/podium/match-awards";
import { AimCoach } from "./aim-coach";
import { FriendResult, TurnBanner } from "./friend-battle";
import { StarRow } from "./star-row";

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
  const { width, height } = useGameLayout();
  const friends = friendFighters(useLocalSearchParams<{ p1?: string; p2?: string }>());
  const newBattle = (first = 0) => friends
    ? new Battle(profile.arena, friends[0], profile.difficulty, friends[1], { first })
    : new Battle(profile.arena, profile.hero, profile.difficulty, rivalFor(profile.hero, profile.wins), undefined, challengeFor(profile.wins, profile.losses, profile.difficulty));
  const [battle, setBattle] = useState(() => newBattle());
  /** Matches won by each friend, and who began the last one. */
  const [series, setSeries] = useState<[number, number]>([0, 0]);
  const starter = useRef(0);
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
      if (battle.versus) {
        // Friends play for honour: no coins, no win streak.
        setSeries(([one, two]) => battle.winner === 0 ? [one + 1, two] : [one, two + 1]);
        return;
      }
      const won = battle.winner === 0;
      setReward(battleReward(won, latest.current.profile.streak));
      latest.current.finish(won, matchAwards(battle).coins);
    }
  }, [battle]);
  const restart = () => {
    flags.current = { paused: false, result: false };
    setPaused(false); setReward({ coins: 0, gems: 0 });
    setStageVersion(version => version + 1);
    // The first throw is an advantage, so friends take turns at it. A restart changes nothing.
    if (result) starter.current = 1 - starter.current;
    setBattle(newBattle(starter.current));
  };
  // Kept between draws, so the buttons are left alone while a pull changes the numbers.
  const pickSpecial = useCallback((id: ThrowId) => { battle.pickSpecial(id); refresh(n => n + 1); }, [battle]);
  const stepAngle = useCallback((way: number) => { battle.aim(battle.angle + way * 2, battle.power); }, [battle]);
  const stepPower = useCallback((way: number) => { battle.aim(battle.angle, battle.power + way * 3); }, [battle]);
  const leave = () => { battle.setPaused(true); router.dismissTo("/"); };
  const [player, opponent] = battle.heroes;
  const awards = matchAwards(battle);
  // The next rival is already known, because finishing the match has updated the win count.
  const next = heroName(rivalFor(player, profile.wins));
  // Three buttons in one row keep the whole result visible on short phones.
  const short = height < 440;
  // The announcer has the last word when the result opens.
  useEffect(() => { if (result) speak(battle.winner === 0 || battle.versus ? "announcer-win" : "announcer-lose"); }, [result, battle]);
  const arena = arenas.find(a => a.id === profile.arena)!;
  const friend = battle.versus;
  const won = friend || battle.winner === 0;
  const again = friend || !won ? "Rematch" : "Next rival";
  const change = friend
    ? { label: "Fighters", icon: "fighters", go: () => router.dismissTo("/versus") }
    : { label: "Arena", icon: "arenas", go: () => router.replace("/arenas") };
  const onRight = battle.turn === 1;
  const aiming = battle.canAim();
  /** Whose buttons are on the screen. The computer needs none. */
  const seat = friend ? battle.turn : 0;
  const icy = battle.frozen[1 - battle.turn], throwing = battle.phase === "windup" || battle.phase === "flight";
  const news = battle.canAim()
    ? icy ? `${friend ? `PLAYER ${2 - battle.turn}` : "RIVAL"} IS FROZEN! THROW AGAIN!` : friend ? `PLAYER ${battle.turn + 1}, YOUR TURN!` : ""
    : throwing && battle.shotSpecial === "power" ? `${powers[battle.heroes[battle.turn]].name.toUpperCase()}!`
    : icy && !battle.playerThrows ? "BRRR! YOU ARE FROZEN!" : "";
  const accuracy = battle.shots > 0 ? Math.round((battle.hits / battle.shots) * 100) : 0;
  // The finished match has already been counted, so a higher level now is a new one.
  const rank = rankFor(profile.wins);
  const levelUp = result && !friend && won && rank.level > battle.challenge.level;
  const resultSubtitle = levelUp
    ? `You are a ${rank.title} now! ${levelNews[rank.level - 1]}`
    : friend
    ? `${heroName(battle.heroes[battle.winner ?? 0])} rules the summit!`
    : won
    ? `${awards.title}  Next rival: ${next}`
    : `${awards.title}  ${awards.tip}`;
  return <View style={s.root}>
    <BattleStage key={stageVersion} battle={battle} profile={profile} running={!paused && !result} paused={paused} onState={onState}
      onRetry={() => setStageVersion(version => version + 1)} onLeave={leave} />
    <SafeAreaView style={s.overlay} pointerEvents="box-none">
      {battle.started ? <BattleHud
        width={width}
        player={player}
        opponent={opponent}
        playerHp={battle.hp[0]}
        cpuHp={battle.hp[1]}
        turn={battle.turn}
        arenaName={battle.phase === "intro" ? arena.name : undefined}
        wind={battle.wind}
        // Advice about the last throw is not meant for the friend who aims now.
        feedback={battle.feedbackTime > 0 && !(friend && battle.canAim()) ? battle.feedback : ""}
        onPause={pause}
        friend={friend}
      /> : null}
      {battle.canAim() && battle.opponentOffscreen() ? (
        <View pointerEvents="none" accessible accessibilityLabel={`Opponent is ${battle.opponentDistance()} metres to the ${onRight ? "left" : "right"}`} style={[s.opponentMarker, onRight && s.opponentLeft]}>
          <SkinSurface kind="panel-purple" />
          <Image source={battleAvatars[onRight ? player : opponent]} accessible={false} resizeMode="contain" fadeDuration={0} style={s.opponentAvatar} />
          <Text style={s.opponentDistance}>{onRight ? `◀ ${battle.opponentDistance()} m` : `${battle.opponentDistance()} m ▶`}</Text>
        </View>
      ) : null}
      {battle.started && battle.phase === "intro" ? (
        <View pointerEvents="none" style={s.intro}>
          <View style={s.versus}>
            <SkinSurface kind="panel-purple" />
            <Text numberOfLines={1} style={s.versusName}>{heroName(player)}</Text>
            <Text style={s.versusMark}>VS</Text>
            <Text numberOfLines={1} style={s.versusName}>{heroName(opponent)}</Text>
          </View>
          <Text style={s.introHint}>{friend ? "" : `Level ${battle.challenge.level} rival  ·  `}Tap to skip</Text>
        </View>
      ) : null}
      {battle.started ? (
        <SpecialPicker hidden={!aiming} giant={battle.specials.giant} bouncy={battle.specials.bouncy} dizzy={battle.specials.dizzy} hero={battle.heroes[seat]} charge={battle.charge[seat]} selected={battle.special} onPick={pickSpecial} right={seat === 1} />
      ) : null}
      {battle.canAim() && battle.shots === 0 && (profile.battles === 0 || onRight) && !battle.aimPull.active ? <AimCoach key={battle.turn} right={onRight} /> : null}
      {news && !battle.aimPull.active ? <TurnBanner key={`${stageVersion}-${battle.turnNumber}-${news}`} side={battle.turn} text={news} /> : null}
      <View pointerEvents="box-none" style={s.bottom}>
        {battle.started ? <>
          {aiming && (battle.shots === 0 || battle.special || battle.dizzy[battle.turn]) ? <View pointerEvents="none" style={s.hint}>
            <BattlePlate kind="turn" />
            <Text style={s.hintText}>{battle.special === "power" ? `${powers[battle.heroes[battle.turn]].name}: ${powers[battle.heroes[battle.turn]].detail}` : battle.special ? specials.find(({ id }) => id === battle.special)!.detail : battle.dizzy[battle.turn] ? "You are dizzy! This throw will wobble." : "Pull back to aim. Release to throw."}</Text>
          </View> : null}
          <View pointerEvents={aiming ? "box-none" : "none"} {...outOfSight(!aiming)} style={[s.controls, !aiming && s.waiting]}>
            <Adjust label="Angle" value={`${battle.angle}°`} onStep={stepAngle} />
            <Adjust label="Power" value={`${battle.power}%`} onStep={stepPower} />
            <Pressable sound={null} accessibilityRole="button" onPress={() => battle.fire()}
              style={({ pressed }) => [s.throwButton, pressed && s.pressed]}>
              <BattlePlate kind="throw" />
              <Text style={s.throwText}>Throw</Text>
            </Pressable>
          </View>
        </> : null}
      </View>
    </SafeAreaView>
    {paused || result ? (
      <GameOverlay onClose={result ? leave : resume}>
        <PopupViewport dimmed>
          <GamePopup
            title={result ? friend ? `Player ${(battle.winner ?? 0) + 1} wins!` : levelUp ? `Level ${rank.level}!` : won ? "Victory!" : "Match lost" : "Paused"}
            subtitle={result ? resultSubtitle : undefined}
            maxWidth={result ? 540 : 480}
            crest={<Image source={result ? cartoonArt[won ? "trophy" : "icon-battle"] : battlePauseCrest} accessible={false} resizeMode="contain" style={s.popupCrest} />}
            actions={result && short ? (
              <PopupActionRow>
                <PopupAction style={popupRowAction} icon="replay" onPress={restart}>{again}</PopupAction>
                <PopupAction secondary style={popupRowAction} icon={change.icon} onPress={change.go}>{change.label}</PopupAction>
                <PopupAction secondary style={popupRowAction} icon="home" onPress={leave}>Home</PopupAction>
              </PopupActionRow>
            ) : (
              <>
                <PopupAction icon={result ? "replay" : undefined} onPress={result ? restart : resume}>{result ? again : "Resume"}</PopupAction>
                <PopupActionRow>
                  <PopupAction secondary style={popupRowAction} icon={result ? change.icon : "replay"} onPress={result ? change.go : restart}>{result ? `Change ${change.label.toLowerCase()}` : "Restart"}</PopupAction>
                  <PopupAction secondary style={popupRowAction} icon="home" onPress={leave}>Home</PopupAction>
                </PopupActionRow>
              </>
            )}
          >
            {result && friend ? <FriendResult battle={battle} series={series} /> : result ? (
              <>
                <PopupFeatureCard style={s.rewardCard}>
                  {won ? <StarRow stars={awards.stars} /> : <Text style={s.rewardHeading}>Consolation bonus</Text>}
                  <View style={s.rewardLine}>
                    <View style={s.rewardPill}>
                      <Badge kind="coin" size={24} />
                      <Text style={s.reward}>+{reward.coins + awards.coins} coins</Text>
                    </View>
                    {reward.gems > 0 ? (
                      <View style={s.rewardPill}>
                        <Badge kind="gem" size={23} />
                        <Text style={s.reward}>+{reward.gems} diamonds</Text>
                      </View>
                    ) : null}
                  </View>
                  {awards.bonuses.length ? (
                    <Text style={s.bonusLine}>{awards.bonuses.map(({ label, coins }) => `${label} +${coins}`).join("  ·  ")}</Text>
                  ) : null}
                  {won && reward.gems === 0 && (height >= 380 || !awards.bonuses.length || profile.streak === 2) ? (
                    <Text style={s.streakHint}>{profile.streak === 2 ? "2 wins in a row · 1 more for bonus diamonds!" : "Reach a 3-win streak to earn bonus diamonds!"}</Text>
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
                    <Text style={s.pauseTurn}>Turn {battle.turnNumber}</Text>
                  </View>
                  <View style={s.pauseBars}>
                    <View style={s.pauseBarCol}>
                      <View style={s.pauseBarLabels}>
                        <Text style={s.pausePlayerHp}>{friend ? "PLAYER 1" : "YOU"}</Text>
                        <Text style={s.pausePlayerHp}>{battle.hp[0]} HP</Text>
                      </View>
                      <View style={s.pauseTrack}>
                        <SkinSurface kind="progress-track" />
                        <View style={[s.pauseFill, { transform: [{ scaleX: Math.max(0, Math.min(1, battle.hp[0] / 100)) }] }]}>
                          <SkinSurface kind="progress-fill" />
                        </View>
                      </View>
                    </View>
                    <View style={s.pauseBarCol}>
                      <View style={s.pauseBarLabels}>
                        <Text style={s.pauseCpuHp}>{friend ? "PLAYER 2" : "CPU"}</Text>
                        <Text style={s.pauseCpuHp}>{battle.hp[1]} HP</Text>
                      </View>
                      <View style={s.pauseTrack}>
                        <SkinSurface kind="progress-track" />
                        <View style={[s.pauseFill, { transform: [{ scaleX: Math.max(0, Math.min(1, battle.hp[1] / 100)) }] }]}>
                          <SkinSurface kind="progress-fill-red" />
                        </View>
                      </View>
                    </View>
                  </View>
                </PopupFeatureCard>
                <View style={s.pauseToggles}>
                  <Pressable accessibilityRole="switch" accessibilityState={{ checked: profile.sound }} onPress={() => update({ sound: !profile.sound })} style={s.pauseToggle}>
                    <SkinSurface kind="panel-cream" />
                    <Text style={s.pauseToggleLabel}>Sounds</Text>
                    <Image source={cartoonArt[profile.sound ? "toggle-on" : "toggle-off"]} accessible={false} resizeMode="contain" style={s.pauseToggleImg} />
                  </Pressable>
                  <Pressable accessibilityRole="switch" accessibilityState={{ checked: profile.music }} onPress={() => update({ music: !profile.music })} style={s.pauseToggle}>
                    <SkinSurface kind="panel-cream" />
                    <Text style={s.pauseToggleLabel}>Music</Text>
                    <Image source={cartoonArt[profile.music ? "toggle-on" : "toggle-off"]} accessible={false} resizeMode="contain" style={s.pauseToggleImg} />
                  </Pressable>
                </View>
              </>
            )}
          </GamePopup>
        </PopupViewport>
      </GameOverlay>
    ) : null}
  </View>;
}
const Adjust = memo(function Adjust({ label, value, onStep }: { label: string; value: string; onStep: (way: number) => void }) {
  return <View style={s.adjust}>
    <BattlePlate kind="adjust" />
    <Pressable accessibilityRole="button" accessibilityLabel={`Decrease ${label}`} onPress={() => onStep(-1)}
      style={({ pressed }) => [s.adjustButton, pressed && s.pressed]}><View style={s.step}><SkinSurface kind="tile-gold" corner={12} /><Text style={s.symbol}>−</Text></View></Pressable>
    <View style={s.readout}>
      <Text style={s.adjustLabel}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={`Increase ${label}`} onPress={() => onStep(1)}
      style={({ pressed }) => [s.adjustButton, pressed && s.pressed]}><View style={s.step}><SkinSurface kind="tile-gold" corner={12} /><Text style={s.symbol}>+</Text></View></Pressable>
  </View>;
});
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night }, overlay: { ...StyleSheet.absoluteFill, justifyContent: "space-between" },
  opponentMarker: { position: "absolute", right: 12, top: "42%", flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6 },
  opponentLeft: { right: "auto", left: 12 },
  opponentAvatar: { width: 26, height: 26 },
  opponentDistance: { color: colors.gold, fontSize: 13, fontWeight: "900", fontVariant: ["tabular-nums"] },
  intro: { position: "absolute", bottom: 12, left: 0, right: 0, alignItems: "center", gap: 7 },
  versus: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingVertical: 8, maxWidth: "94%" },
  versusName: { flexShrink: 1, color: colors.cream, fontSize: 18, fontWeight: "900" },
  versusMark: { color: "#ffd23f", fontSize: 24, lineHeight: 28, fontWeight: "900" },
  introHint: { overflow: "hidden", paddingHorizontal: 14, paddingVertical: 5, borderRadius: 12, backgroundColor: "#2e1c3ecc", color: colors.cream, fontSize: 13, fontWeight: "800" },
  bottom: { paddingHorizontal: 6, paddingBottom: 8, alignItems: "center", gap: 5 },
  hint: { paddingHorizontal: 20, paddingTop: 5, paddingBottom: 7, maxWidth: "100%" },
  hintText: { color: colors.cream, fontSize: 12, fontWeight: "800", textAlign: "center" },
  controls: { flexDirection: "row", gap: 8, alignItems: "stretch", maxWidth: "100%" },
  waiting: { opacity: 0 },
  adjust: { flexDirection: "row", alignItems: "center", minWidth: 0, flexShrink: 1, paddingHorizontal: 8 },
  adjustButton: { width: 48, minHeight: 52, alignItems: "center", justifyContent: "center" },
  step: { width: 38, height: 38, alignItems: "center", justifyContent: "center", paddingBottom: 3 },
  readout: { alignItems: "center", minWidth: 46, justifyContent: "center", paddingTop: 4, paddingBottom: 2 },
  symbol: { color: colors.ink, fontSize: 22, lineHeight: 26, fontWeight: "900" },
  adjustLabel: { fontSize: 12, lineHeight: 15, fontWeight: "800", color: colors.muted },
  value: { fontSize: 17, lineHeight: 21, fontWeight: "900", color: colors.ink, fontVariant: ["tabular-nums"] },
  throwButton: { minHeight: 56, minWidth: 116, paddingHorizontal: 22, paddingBottom: 2, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  throwText: { color: "#2b1606", fontSize: 20, fontWeight: "900" },
  pressed: { opacity: 0.74 },
  popupCrest: { width: 36, height: 36 },
  rewardCard: { alignItems: "center", paddingVertical: 8, gap: 4 },
  rewardHeading: { color: colors.lilac, fontSize: 12, fontWeight: "900", textTransform: "uppercase", letterSpacing: 0.6 },
  rewardLine: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 14 },
  rewardPill: { flexDirection: "row", alignItems: "center", gap: 5 },
  reward: { fontSize: 19, fontWeight: "900", color: colors.gold, fontVariant: ["tabular-nums"] },
  bonusLine: { color: colors.good, fontSize: 12, fontWeight: "900", textAlign: "center" },
  streakHint: { color: colors.lilac, fontSize: 12, fontWeight: "700", textAlign: "center" },
  pauseStatus: { gap: 8, paddingVertical: 10 },
  pauseTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  pauseArena: { flexDirection: "row", alignItems: "center", gap: 7, flexShrink: 1 },
  pauseArenaIcon: { width: 22, height: 22 },
  pauseArenaName: { color: colors.cream, fontSize: 15, fontWeight: "900" },
  pauseTurn: { color: colors.gold, fontSize: 12, fontWeight: "900", textTransform: "uppercase" },
  pauseBars: { flexDirection: "row", gap: 12 },
  pauseBarCol: { flex: 1, minWidth: 0, gap: 3 },
  pauseBarLabels: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  pauseTrack: { height: 11, borderRadius: 5, overflow: "hidden" },
  pauseFill: { position: "absolute", left: 2, right: 2, top: 2, bottom: 2, transformOrigin: "left center" },
  pausePlayerHp: { color: colors.good, fontSize: 12, fontWeight: "900", fontVariant: ["tabular-nums"] },
  pauseCpuHp: { color: colors.bad, fontSize: 12, fontWeight: "900", fontVariant: ["tabular-nums"] },
  pauseToggles: { flexDirection: "row", gap: 8 },
  pauseToggle: { flex: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 6 },
  pauseToggleLabel: { color: colors.ink, fontSize: 13, fontWeight: "900" },
  pauseToggleImg: { width: 44, height: 22 },
});
