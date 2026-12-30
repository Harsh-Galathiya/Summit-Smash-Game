import { colors } from "@/game/podium/design-system";
import { memo } from "react";
import { StyleSheet, View } from "react-native";
import type { HeroId } from "@/game/podium/catalog";
import { BattleHealth } from "./battle-health";
import { BattlePlate } from "./battle-plate";
import { PodiumText as Text } from "./podium-text";
import { UtilityButton } from "./podium-ui";
import { Image } from "./game-image";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { SkinSurface } from "./skin-surface";

export const BattleHud = memo(function BattleHud({
  width, player, opponent, playerHp, cpuHp, turn, arenaName, wind, feedback, onPause, friend = false,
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
  friend?: boolean;
}) {
  const stacked = width < 510;
  const compact = width < 720;
  const turnLabel = arenaName ?? (friend ? `PLAYER ${turn + 1}` : turn === 0 ? "YOUR TURN" : "CPU TURN");
  const windLabel = wind === 0 ? "Wind calm" : `Wind ${Math.abs(wind)} ${wind > 0 ? "right" : "left"}`;
  // A landed hit is drawn large at the fighter; this copy is then only for screen readers.
  const landed = /HIT!|HEADSHOT/.test(feedback);
  const status = (
    <View pointerEvents="none" style={[s.status, compact && s.compactStatus, stacked && s.stackedStatus]}>
      <BattlePlate kind="turn" />
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.78}
        maxFontSizeMultiplier={1.25}
        style={[s.turn, !arenaName && (friend || turn === 0) && s.playerTurn]}
      >
        {turnLabel}
      </Text>
      <View style={s.windRow}>
        {wind !== 0 ? (
          <Image
            source={cartoonArt["icon-wind"]}
            accessible={false}
            resizeMode="contain"
            style={[s.windIcon, wind < 0 && s.windLeft]}
          />
        ) : null}
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          maxFontSizeMultiplier={1.25}
          style={s.wind}
        >
          {windLabel}
        </Text>
      </View>
    </View>
  );

  return (
    <View pointerEvents="box-none" style={[s.hud, compact && s.compactHud]}>
      <View pointerEvents="box-none" style={s.row}>
        <BattleHealth hero={player} hp={playerHp} active={!arenaName && turn === 0} compact={compact} friend={friend} />
        {stacked ? null : status}
        <BattleHealth hero={opponent} hp={cpuHp} active={!arenaName && turn === 1} compact={compact} computer friend={friend} />
        <UtilityButton icon="pause" label="Pause game" onPress={onPause} style={compact ? s.compactPause : undefined} />
      </View>
      {stacked ? status : null}
      {feedback ? (
        <View pointerEvents="none" style={[s.feedbackWrap, landed && s.spokenOnly]}>
          <SkinSurface kind="panel-cream" />
          <Text accessibilityLiveRegion="polite" style={s.feedback}>{feedback}</Text>
        </View>
      ) : null}
    </View>
  );
});

const s = StyleSheet.create({
  hud: { width: "100%", maxWidth: 960, alignSelf: "center", paddingHorizontal: 10, paddingTop: 6, gap: 5 },
  compactHud: { paddingTop: 4, paddingHorizontal: 6, gap: 4 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  status: {
    minWidth: 156, maxWidth: 184, height: 54,
    alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 5, gap: 2,
  },
  compactStatus: { minWidth: 128, maxWidth: 148, height: 48, paddingHorizontal: 10 },
  stackedStatus: { width: "auto", maxWidth: "100%", alignSelf: "center", flexDirection: "row", height: 36, minWidth: 0, gap: 10, paddingHorizontal: 14 },
  turn: { flexShrink: 1, color: colors.cream, fontWeight: "900", fontSize: 13, lineHeight: 16, textAlign: "center" },
  playerTurn: { color: colors.gold },
  windRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  windIcon: { width: 17, height: 12 },
  windLeft: { transform: [{ scaleX: -1 }] },
  wind: { color: colors.lilac, fontSize: 12, lineHeight: 15, fontWeight: "800" },
  compactPause: { width: 48, height: 48 },
  feedbackWrap: { alignSelf: "center", maxWidth: "100%", paddingHorizontal: 14, paddingVertical: 5 },
  spokenOnly: { opacity: 0 },
  feedback: { color: colors.ink, fontSize: 13, fontWeight: "900", textAlign: "center" },
});
