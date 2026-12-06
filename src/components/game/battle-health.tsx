import { memo, useEffect } from "react";
import { Image } from "@/components/game/game-image";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { battleAvatars } from "@/game/podium/battle-art";
import type { HeroId } from "@/game/podium/catalog";
import { PodiumText as Text } from "./podium-text";
import { BattlePlate } from "./battle-plate";

export const BattleHealth = memo(function BattleHealth({ hero, hp, active, compact, computer = false }: {
  hero: HeroId; hp: number; active: boolean; compact: boolean; computer?: boolean;
}) {
  const fill = useSharedValue(hp / 100);
  useEffect(() => { fill.set(hp === 100 ? 1 : withTiming(hp / 100, { duration: 210 })); }, [fill, hp]);
  const animatedFill = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.get() }] }));
  return <View pointerEvents="none" style={[s.panel, compact && s.compactPanel, computer && s.cpuPanel]}>
    <BattlePlate kind={computer ? "cpu" : "player"} />
    <View style={[s.portrait, compact && s.compactPortrait, computer && s.cpuPortrait]}>
      <Image source={battleAvatars[hero]} accessible={false} resizeMode="contain" fadeDuration={0} style={[s.avatar, computer && s.cpuAvatar]} />
    </View>
    <View style={s.info}>
      <View style={[s.titleRow, computer && s.cpuTitle]}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[s.label, active && s.activeLabel]}>{computer ? "CPU" : "YOU"}</Text>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[s.hp, computer && s.cpuHp]}>{hp} HP</Text>
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel={computer ? "Computer health" : "Your health"}
        accessibilityValue={{ min: 0, max: 100, now: hp }} style={s.track}>
        <Animated.View style={[s.fill, computer && s.cpuFill, animatedFill]} />
      </View>
    </View>
  </View>;
});

const s = StyleSheet.create({
  panel: {
    flex: 1, minWidth: 0, minHeight: 50, flexDirection: "row", alignItems: "center", padding: 7, gap: 8,
    paddingHorizontal: 19,
  },
  compactPanel: { paddingVertical: 5, paddingHorizontal: 14, gap: 5 },
  cpuPanel: { flexDirection: "row-reverse" },
  cpuTitle: { flexDirection: "row-reverse" },
  activeLabel: { color: "#ffdb87" },
  portrait: { width: 34, height: 34, borderRadius: 8, borderWidth: 1, borderColor: "#b58756", backgroundColor: "#51394b", padding: 2 },
  compactPortrait: { width: 27, height: 27, borderRadius: 6 },
  cpuPortrait: { borderColor: "#b37965", backgroundColor: "#663e4a" },
  avatar: { height: "100%", width: "100%" },
  cpuAvatar: { transform: [{ scaleX: -1 }] },
  info: { flex: 1, minWidth: 0, gap: 3 },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 3 },
  label: { flexShrink: 1, color: "#fff1d6", fontSize: 12, lineHeight: 15, fontWeight: "900" },
  hp: { color: "#b7efb2", fontSize: 12, lineHeight: 16, fontWeight: "900", fontVariant: ["tabular-nums"] },
  cpuHp: { color: "#ffb89f" },
  track: { height: 7, borderRadius: 4, backgroundColor: "#160f22", overflow: "hidden" },
  fill: { height: "100%", width: "100%", transformOrigin: "left center", backgroundColor: "#83d096" },
  cpuFill: { backgroundColor: "#ef967e", transformOrigin: "right center" },
});
