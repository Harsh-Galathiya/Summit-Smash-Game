import { colors } from "@/game/podium/design-system";
import { memo, useEffect } from "react";
import { Image } from "@/components/game/game-image";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { battleAvatars } from "@/game/podium/battle-art";
import type { HeroId } from "@/game/podium/catalog";
import { PodiumText as Text } from "./podium-text";
import { BattlePlate } from "./battle-plate";
import { SkinSurface } from "./skin-surface";

export const BattleHealth = memo(function BattleHealth({ hero, hp, active, compact, computer = false, friend = false }: {
  hero: HeroId; hp: number; active: boolean; compact: boolean; computer?: boolean;
  /** Two people play, so both sides are called by number. */
  friend?: boolean;
}) {
  const fill = useSharedValue(hp / 100);
  useEffect(() => { fill.set(hp === 100 ? 1 : withTiming(hp / 100, { duration: 210 })); }, [fill, hp]);
  const animatedFill = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  return (
    <View pointerEvents="none" style={[s.panel, compact && s.compactPanel, computer && s.cpuPanel]}>
      <BattlePlate kind={computer ? "cpu" : "player"} />
      <View style={[s.portrait, compact && s.compactPortrait]}>
        <SkinSurface kind={active ? "tile-gold" : "utility"} />
        <Image source={battleAvatars[hero]} accessible={false} resizeMode="contain" fadeDuration={0} style={[s.avatar, computer && s.cpuAvatar]} />
      </View>
      <View style={s.info}>
        <View style={[s.titleRow, computer && s.cpuTitle]}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[s.label, active && s.activeLabel]}>{friend ? computer ? "PLAYER 2" : "PLAYER 1" : computer ? "CPU" : "YOU"}</Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[s.hp, computer && s.cpuHp]}>{hp} HP</Text>
        </View>
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={friend ? `Player ${computer ? 2 : 1} health` : computer ? "Computer health" : "Your health"}
          accessibilityValue={{ min: 0, max: 100, now: hp }}
          style={[s.track, compact && s.compactTrack]}
        >
          <SkinSurface kind="progress-track" />
          <Animated.View style={[s.fill, { transformOrigin: computer ? "right center" : "left center" }, animatedFill]}>
            <SkinSurface kind={computer ? "progress-fill-red" : "progress-fill"} corner={4} />
          </Animated.View>
        </View>
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  panel: {
    flex: 1, minWidth: 0, maxWidth: 300, height: 54, flexDirection: "row", alignItems: "center",
    paddingHorizontal: 10, paddingVertical: 6, gap: 8,
  },
  compactPanel: { height: 48, paddingHorizontal: 8, paddingVertical: 5, gap: 6 },
  cpuPanel: { flexDirection: "row-reverse" },
  cpuTitle: { flexDirection: "row-reverse" },
  activeLabel: { color: colors.gold },
  portrait: { width: 38, height: 38, padding: 4 },
  compactPortrait: { width: 32, height: 32, padding: 3 },
  avatar: { height: "100%", width: "100%" },
  cpuAvatar: { transform: [{ scaleX: -1 }] },
  info: { flex: 1, minWidth: 0, gap: 3 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 4 },
  label: { flexShrink: 1, color: colors.cream, fontSize: 12, lineHeight: 14, fontWeight: "900" },
  hp: { color: colors.good, fontSize: 12, lineHeight: 14, fontWeight: "900", fontVariant: ["tabular-nums"] },
  cpuHp: { color: colors.bad },
  track: { height: 14, borderRadius: 6, overflow: "hidden" },
  compactTrack: { height: 12 },
  fill: { position: "absolute", left: 2, right: 2, top: 2, bottom: 2 },
});
