import { memo } from "react";
import { StyleSheet, View } from "react-native";
import type { HeroId } from "@/game/podium/catalog";
import { BattleHealth } from "./battle-health";
import { BattlePlate } from "./battle-plate";
import { PodiumText as Text } from "./podium-text";
import { UtilityButton } from "./podium-ui";

export const BattleHud = memo(function BattleHud({
  width, player, opponent, playerHp, cpuHp, turn, arenaName, wind, feedback, onPause,
}: {
  width: number;
  player: HeroId;
  opponent: HeroId;
  playerHp: number;
  cpuHp: number;
  turn: number;
  arenaName?: string;
  wind: number;
  feedback: string;
  onPause: () => void;
}) {
  const stacked = width < 510;
  const compact = width < 720;
  const turnLabel = arenaName ?? (turn === 0 ? "YOUR TURN" : "CPU TURN");
  const windLabel = wind === 0 ? "Wind calm" : `Wind ${Math.abs(wind)} ${wind > 0 ? "right" : "left"}`;
  const status = (
    <View pointerEvents="none" style={[s.status, compact && s.compactStatus, stacked && s.stackedStatus]}>
      <BattlePlate kind="turn" />
      <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[s.turn, turn === 0 && s.playerTurn]}>{turnLabel}</Text>
      <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={s.wind}>{windLabel}</Text>
    </View>
  );

  return (
    <View pointerEvents="box-none" style={[s.hud, compact && s.compactHud]}>
      <View pointerEvents="box-none" style={s.row}>
        <BattleHealth hero={player} hp={playerHp} active={!arenaName && turn === 0} compact={compact} />
        {stacked ? null : status}
        <BattleHealth hero={opponent} hp={cpuHp} active={!arenaName && turn === 1} compact={compact} computer />
        <UtilityButton icon="pause" label="Pause game" onPress={onPause} />
      </View>
      {stacked ? status : null}
      {feedback ? <Text pointerEvents="none" accessibilityLiveRegion="polite" style={s.feedback}>{feedback}</Text> : null}
    </View>
  );
});

const s = StyleSheet.create({
  hud: { width: "100%", maxWidth: 940, alignSelf: "center", paddingHorizontal: 8, paddingTop: 6, gap: 5 },
  compactHud: { paddingTop: 4, paddingHorizontal: 6, gap: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  status: {
    width: 154, minHeight: 50,
    alignItems: "center", justifyContent: "center", paddingHorizontal: 12, paddingBottom: 3,
  },
  compactStatus: { width: 110 },
  stackedStatus: { width: "auto", maxWidth: "100%", alignSelf: "center", flexDirection: "row", minHeight: 28, gap: 12, paddingHorizontal: 14 },
  turn: { flexShrink: 1, color: "#fff0d2", fontWeight: "900", fontSize: 13, lineHeight: 16 },
  playerTurn: { color: "#ffe29e" },
  wind: { color: "#dfc8dc", fontSize: 11, lineHeight: 14 },
  feedback: {
    alignSelf: "center", maxWidth: "100%", backgroundColor: "#fff0d2ee", color: "#694638",
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, fontSize: 13, fontWeight: "900",
  },
});

