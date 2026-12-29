import { colors } from "@/game/podium/design-system";
import { useEffect, useState } from "react";
import { StyleSheet, View, useWindowDimensions, type ImageRequireSource } from "react-native";
import Animated, { Easing, FadeInDown, FadeOut, ReduceMotion, ZoomIn, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { Image } from "@/components/game/game-image";
import { battleBackdrops, battleFighters } from "@/game/podium/battle-art";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { LoadingBar } from "./loading-bar";
import { SunRays } from "./sun-rays";

const minimumDisplayMs = 2400;
const artworkTimeoutMs = 2400;
type SplashLayer = "illustration" | "title";

const lines = ["Waking up the leaders…", "Boiling the chai…", "Combing the big hair…", "Fluffing Santa's beard…", "Watering the flower pot…", "Peeling the potatoes…", "Steaming the dhokla…", "Asking the cow to move…", "Packing the briefcase…"];
const readyLine = ["Let's smash!"];

/** Peeks in from below with a bounce, then keeps bobbing to its own beat. */
function Bobber({ source, order, width, height, flip = false }: { source: ImageRequireSource; order: number; width: number; height: number; flip?: boolean }) {
  const still = useReducedMotion();
  const beat = useSharedValue(0);
  useEffect(() => {
    if (!still) beat.set(withDelay(order * 170, withRepeat(withTiming(1, { duration: 620 + order * 45, easing: Easing.inOut(Easing.quad) }), -1, true)));
    return () => { beat.set(0); };
  }, [beat, order, still]);
  const bob = useAnimatedStyle(() => ({ transform: [
    { translateY: -beat.get() * height * 0.045 }, { rotate: `${(beat.get() - 0.5) * 5}deg` }, { scaleY: 0.985 + beat.get() * 0.03 },
  ] }));
  return <Animated.View entering={FadeInDown.delay(120 + order * 110).springify().damping(11).stiffness(150).reduceMotion(ReduceMotion.System)}>
    <Animated.View style={[{ transformOrigin: "bottom" }, bob]}>
      <Image source={source} accessible={false} resizeMode="contain" fadeDuration={0} style={{ width, height, transform: [{ scaleX: flip ? -1 : 1 }] }} />
    </Animated.View>
  </Animated.View>;
}

/** The opening screen. `progress` is the real share of pictures and 3D fighters that are ready. */
export function LaunchSplash({ booted, progress, onReveal, onComplete }: {
  booted: boolean; progress: number; onReveal: () => void; onComplete: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const [laidOut, setLaidOut] = useState(false);
  const [loadedLayers, setLoadedLayers] = useState<ReadonlySet<SplashLayer>>(() => new Set());
  const [artTimedOut, setArtTimedOut] = useState(false);
  const [minimumElapsed, setMinimumElapsed] = useState(false);
  const artSettled = loadedLayers.size === 2 || artTimedOut;
  const done = booted && artSettled && progress >= 1;
  const shown = Math.min(1, 0.08 * Number(booted) + 0.92 * progress);
  const percent = Math.round(shown * 100);

  useEffect(() => { if (laidOut && artSettled) onReveal(); }, [laidOut, artSettled, onReveal]);
  useEffect(() => {
    const fallback = setTimeout(() => setArtTimedOut(true), artworkTimeoutMs);
    return () => clearTimeout(fallback);
  }, []);
  useEffect(() => {
    if (!artSettled) return;
    const minimum = setTimeout(() => setMinimumElapsed(true), minimumDisplayMs);
    return () => clearTimeout(minimum);
  }, [artSettled]);
  useEffect(() => {
    if (!minimumElapsed || !done) return;
    // Long enough to see the bar arrive.
    const handoff = setTimeout(onComplete, 450);
    return () => clearTimeout(handoff);
  }, [minimumElapsed, onComplete, done]);

  // A slow camera move toward the palace.
  const camera = useSharedValue(0);
  useEffect(() => { if (!still) camera.set(withTiming(1, { duration: 9000, easing: Easing.out(Easing.quad) })); }, [camera, still]);
  const scenery = useAnimatedStyle(() => ({ transform: [{ scale: 1 + camera.get() * 0.09 }] }));

  const settleLayer = (layer: SplashLayer) => setLoadedLayers((current) => current.has(layer) ? current : new Set([...current, layer]));
  const crowd = Math.min(height * 0.62, width * 0.27), person = crowd * 0.62, ground = height * 0.06;
  const logo = Math.min(width * 0.42, height * 0.86, 560);

  return (
    <Animated.View exiting={FadeOut.duration(360).reduceMotion(ReduceMotion.System)} style={s.launch} onLayout={() => setLaidOut(true)}>
      <Animated.View style={[s.art, scenery]}>
        <Image source={battleBackdrops.palace} accessible={false} resizeMode="cover" fadeDuration={0} onLoadEnd={() => settleLayer("illustration")} style={s.fill} />
      </Animated.View>
      <View style={[s.crowd, { left: width * 0.015, bottom: ground }]}>
        <Bobber source={battleFighters.scout} order={2} width={person} height={crowd * 0.92} />
        <View style={{ marginLeft: -person * 0.36 }}><Bobber source={battleFighters.chai} order={0} width={person} height={crowd} /></View>
      </View>
      <View style={[s.crowd, { right: width * 0.015, bottom: ground }]}>
        <Bobber source={battleFighters.rival} order={1} width={person} height={crowd} flip />
        <View style={{ marginLeft: -person * 0.36 }}><Bobber source={battleFighters.santa} order={3} width={person} height={crowd * 0.95} flip /></View>
      </View>
      <SafeAreaView edges={["top", "left", "right", "bottom"]} style={s.safe}>
        <View style={s.faceoff}>
          <View style={[s.title, { width: logo }]}>
            <View pointerEvents="none" style={s.center}><SunRays size={logo * 1.7} strength={0.3} /></View>
            <Animated.View entering={ZoomIn.springify().damping(9).stiffness(130).withInitialValues({ transform: [{ scale: 0.7 }] }).reduceMotion(ReduceMotion.System)}>
              <Image source={cartoonArt.wordmark} accessibilityLabel="Summit Smash: Leader Fight" fadeDuration={0} resizeMode="contain"
                onLoadEnd={() => settleLayer("title")} style={{ width: logo, height: logo * 0.69 }} />
            </Animated.View>
          </View>
        </View>
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Loading Summit Smash" accessibilityValue={{ min: 0, max: 100, now: percent }}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <LoadingBar progress={shown} width={Math.min(380, width - 40)} lines={done ? readyLine : lines} />
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  launch: { ...StyleSheet.absoluteFill, backgroundColor: colors.night, zIndex: 1, overflow: "hidden" },
  art: { ...StyleSheet.absoluteFill },
  fill: { width: "100%", height: "100%" },
  safe: { flex: 1, justifyContent: "space-between", alignItems: "center", paddingHorizontal: 12, paddingTop: 12, paddingBottom: 16 },
  faceoff: { flex: 1, width: "100%", maxWidth: 1280, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  crowd: { position: "absolute", flexDirection: "row", alignItems: "flex-end" },
  title: { alignItems: "center", justifyContent: "center" },
  center: { position: "absolute", left: "50%", top: "50%", width: 0, height: 0, alignItems: "center", justifyContent: "center" },
});
