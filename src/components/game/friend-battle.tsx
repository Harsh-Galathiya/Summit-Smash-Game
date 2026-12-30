import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from "react-native-reanimated";
import type { Battle } from "@/game/podium/battle";
import { battleAvatars } from "@/game/podium/battle-art";
import { heroName } from "@/game/podium/catalog";
import { colors } from "@/game/podium/design-system";
import { Image } from "./game-image";
import { PopupFeatureCard, PopupStats } from "./game-popup";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";

/** Short news in the middle of a match: whose turn it is, a power, ice. It gets out of the way and never blocks a pull. */
export function TurnBanner({ side, text }: { side: number; text: string }) {
  const still = useReducedMotion();
  const show = useSharedValue(0);
  useEffect(() => {
    show.set(withSequence(still ? withTiming(1, { duration: 1 }) : withSpring(1, { damping: 13, stiffness: 210 }), withDelay(1100, withTiming(0, { duration: 220 }))));
  }, [show, still]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, show.get() * 1.4), transform: [{ scale: 0.7 + show.get() * 0.3 }] }));
  return <View pointerEvents="none" style={[s.bannerPlace, side ? s.bannerLeft : s.bannerRight]}>
    <Animated.View accessible accessibilityLiveRegion="polite" accessibilityLabel={text} style={[s.banner, style]}>
      <SkinSurface kind="panel-purple" />
      <Text style={s.bannerText}>{text}</Text>
    </Animated.View>
  </View>;
}

/** Result of a match between friends: wins so far today, and how well both threw. No coins are won. */
export function FriendResult({ battle, series }: { battle: Battle; series: readonly [number, number] }) {
  const scores = [battle.scoreOf(0), battle.scoreOf(1)];
  return <>
    <PopupFeatureCard style={s.card}>
      {([0, 1] as const).map((side) => <View key={side} style={[s.player, side === 1 && s.right]}>
        <View style={s.portrait}>
          <SkinSurface kind={battle.winner === side ? "tile-gold" : "utility"} />
          <Image source={battleAvatars[battle.heroes[side]]} accessible={false} resizeMode="contain" fadeDuration={0} style={[s.avatar, side === 1 && s.flip]} />
        </View>
        <View style={s.copy}>
          <Text style={[s.player12, battle.winner === side && s.winner, side === 1 && s.textRight]}>PLAYER {side + 1}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[s.name, side === 1 && s.textRight]}>{heroName(battle.heroes[side])}</Text>
        </View>
      </View>)}
      <View pointerEvents="none" accessible accessibilityLabel={`Matches won: player 1 ${series[0]}, player 2 ${series[1]}`} style={s.series}>
        <Text style={s.seriesText}>{series[0]} – {series[1]}</Text>
      </View>
    </PopupFeatureCard>
    <PopupStats stats={scores.flatMap(({ hits, shots, damage }, side) => [[`P${side + 1} hits`, `${hits}/${shots}`], [`P${side + 1} damage`, damage]] as const)} />
  </>;
}

const s = StyleSheet.create({
  // On the open side, away from the thrower and the speech bubble.
  bannerPlace: { position: "absolute", left: 0, right: 0, top: 60, alignItems: "center" },
  bannerLeft: { paddingRight: "32%" },
  bannerRight: { paddingLeft: "32%" },
  banner: { paddingHorizontal: 24, paddingVertical: 7 },
  bannerText: { color: "#ffd23f", fontSize: 24, lineHeight: 30, fontWeight: "900", textAlign: "center" },
  card: { flexDirection: "row", alignItems: "center", gap: 84, paddingVertical: 10 },
  player: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 },
  right: { flexDirection: "row-reverse" },
  textRight: { textAlign: "right" },
  portrait: { width: 48, height: 48, padding: 5 },
  avatar: { width: "100%", height: "100%" },
  flip: { transform: [{ scaleX: -1 }] },
  copy: { flex: 1, minWidth: 0 },
  player12: { color: colors.lilac, fontSize: 12, lineHeight: 15, fontWeight: "900" },
  winner: { color: colors.gold },
  name: { color: colors.cream, fontSize: 14, lineHeight: 18, fontWeight: "900" },
  series: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  seriesText: { color: "#ffd23f", fontSize: 28, lineHeight: 34, fontWeight: "900", fontVariant: ["tabular-nums"] },
});
