import { colors } from "@/game/podium/design-system";
import { useEffect, useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { FadeOut, ReduceMotion, SlideInLeft, SlideInRight, ZoomIn } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { battleBackdrops, battleFighters } from "@/game/podium/battle-art";
import { arenas, heroName, type ArenaId, type HeroId } from "@/game/podium/catalog";
import { Image } from "./game-image";
import { LoadingBar } from "./loading-bar";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";
import { SunRays } from "./sun-rays";

const tips = ["Tip: a hit on the head hurts most!", "Tip: hit twice in a row for a combo!", "Tip: hold a longer pull for more power!", "Tip: watch the wind before you throw!"];

function Corner({ hero, height, right = false }: { hero: HeroId; height: number; right?: boolean }) {
  const slide = (right ? SlideInRight : SlideInLeft).springify().damping(15).stiffness(140).reduceMotion(ReduceMotion.System);
  return <Animated.View entering={slide} style={s.corner}>
    <Image source={battleFighters[hero]} accessible={false} resizeMode="contain" fadeDuration={0} style={{ width: height * 0.72, height, transform: [{ scaleX: right ? -1 : 1 }] }} />
    <View style={s.name}>
      <SkinSurface kind="panel-purple" />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={s.nameText}>{heroName(hero)}</Text>
    </View>
  </Animated.View>;
}

/** Introduces the two fighters while the 3D arena is built behind it. */
export function MatchLoading({ arena, player, opponent }: { arena: ArenaId; player: HeroId; opponent: HeroId }) {
  const { width, height } = useWindowDimensions();
  // The time left is unknown, so the bar moves most of the way and the opening arena finishes it.
  const [progress, setProgress] = useState(0.1);
  useEffect(() => {
    const timer = setInterval(() => setProgress((now) => now + (0.94 - now) * 0.35), 300);
    return () => clearInterval(timer);
  }, []);
  const figure = Math.min(height * 0.5, width * 0.32);
  return <Animated.View accessible accessibilityLiveRegion="polite" accessibilityLabel={`Loading ${arenas.find(({ id }) => id === arena)!.name}. ${heroName(player)} against ${heroName(opponent)}.`}
    exiting={FadeOut.duration(320).reduceMotion(ReduceMotion.System)} style={s.root}>
    <Image source={battleBackdrops[arena]} accessible={false} resizeMode="cover" fadeDuration={0} style={s.art} />
    <View style={s.shade} />
    <SafeAreaView style={s.safe}>
      <Text style={s.place}>{arenas.find(({ id }) => id === arena)!.name}</Text>
      <View style={s.row}>
        <Corner hero={player} height={figure} />
        <View style={s.middle}>
          <View pointerEvents="none" style={s.center}><SunRays size={height * 0.95} strength={0.28} /></View>
          <Animated.View entering={ZoomIn.delay(200).springify().damping(8).stiffness(170).reduceMotion(ReduceMotion.System)}><Text style={s.versus}>VS</Text></Animated.View>
        </View>
        <Corner hero={opponent} height={figure} right />
      </View>
      <LoadingBar progress={progress} width={Math.min(380, width - 40)} lines={tips} />
    </SafeAreaView>
  </Animated.View>;
}

const s = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.night, overflow: "hidden" },
  art: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: "#2a164080" },
  safe: { flex: 1, alignItems: "center", justifyContent: "space-between", paddingTop: 12, paddingBottom: 16, paddingHorizontal: 12 },
  place: { color: colors.cream, fontSize: 22, lineHeight: 27, fontWeight: "900", textShadowColor: "#210d30", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 3 },
  row: { flex: 1, width: "100%", maxWidth: 900, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  corner: { flex: 1, alignItems: "center", zIndex: 1 },
  name: { marginTop: -10, minWidth: 130, maxWidth: "94%", paddingHorizontal: 16, paddingVertical: 6, alignItems: "center" },
  nameText: { color: colors.cream, fontSize: 16, lineHeight: 20, fontWeight: "900" },
  middle: { width: 90, alignItems: "center", justifyContent: "center" },
  center: { position: "absolute", left: "50%", top: "50%", width: 0, height: 0, alignItems: "center", justifyContent: "center" },
  versus: { color: "#ffd23f", fontSize: 58, lineHeight: 68, fontWeight: "900", textShadowColor: "#7a1f3d", textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 6 },
});
