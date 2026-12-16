import { useEffect, useState } from "react";
import { Image } from "@/components/game/game-image";
import { battleBackdrops, battleCup, battleFighters } from "@/game/podium/battle-art";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { Animated, Easing, Platform, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";

const launchArt = battleBackdrops.palace;
const wordmark = cartoonArt.wordmark;
const minimumDisplayMs = 3500;
const artworkTimeoutMs = 2400;
type SplashLayer = "illustration" | "title";

export function LaunchSplash({
  profileReady,
  fontReady,
  assetsLoaded,
  assetsTotal,
  onReveal,
  onComplete,
}: {
  profileReady: boolean;
  fontReady: boolean;
  assetsLoaded: number;
  assetsTotal: number;
  onReveal: () => void;
  onComplete: () => void;
}) {
  const [fill] = useState(() => new Animated.Value(0));
  const [laidOut, setLaidOut] = useState(false);
  const [loadedLayers, setLoadedLayers] = useState<ReadonlySet<SplashLayer>>(() => new Set());
  const [artTimedOut, setArtTimedOut] = useState(false);
  const artSettled = loadedLayers.size === 2 || artTimedOut;
  const [minimumElapsed, setMinimumElapsed] = useState(false);

  const clampedLoaded = Math.min(assetsLoaded, assetsTotal);
  const assetsReady = assetsTotal > 0 && clampedLoaded >= assetsTotal;
  const assetRatio = assetsTotal > 0 ? clampedLoaded / assetsTotal : 0;
  const bootRatio = (Number(profileReady) + Number(fontReady) + Number(artSettled)) / 3;
  const progressRatio = bootRatio * 0.15 + assetRatio * 0.85;
  const percent = Math.round(progressRatio * 100);
  const readyToStart = profileReady && fontReady && artSettled && assetsReady;

  useEffect(() => {
    if (laidOut && artSettled) onReveal();
  }, [laidOut, artSettled, onReveal]);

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
    const animation = Animated.timing(fill, {
      toValue: progressRatio,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [fill, progressRatio]);

  useEffect(() => {
    if (!minimumElapsed || !readyToStart) return;
    const handoff = setTimeout(onComplete, 180);
    return () => clearTimeout(handoff);
  }, [minimumElapsed, onComplete, readyToStart]);

  const settleLayer = (layer: SplashLayer) => {
    setLoadedLayers((current) => current.has(layer) ? current : new Set([...current, layer]));
  };

  const statusText = readyToStart
    ? `Ready · ${clampedLoaded}/${assetsTotal} assets`
    : assetsTotal > 0
      ? `Loading assets · ${clampedLoaded}/${assetsTotal}`
      : "Loading game…";

  return (
    <View style={s.launch} onLayout={() => setLaidOut(true)}>
      <Image source={launchArt} accessible={false} resizeMode="cover" fadeDuration={0} onLoadEnd={() => settleLayer("illustration")} style={s.art} />
      <SafeAreaView edges={["top", "left", "right", "bottom"]} style={s.safe}>
        <View style={s.faceoff}>
          <Image source={battleFighters.chai} accessible={false} resizeMode="contain" style={s.launchFighter} />
          <Image
            source={wordmark}
            accessibilityLabel="Summit Smash: Leader Fight"
            fadeDuration={0}
            resizeMode="contain"
            onLoadEnd={() => settleLayer("title")}
            style={s.wordmark}
          />
          <Image source={battleFighters.rival} accessible={false} resizeMode="contain" style={[s.launchFighter, s.mirrored]} />
        </View>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Loading Summit Smash"
          accessibilityValue={{ min: 0, max: 100, now: percent }}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          style={s.loader}
        >
          <SkinSurface kind="panel-purple" corner={20} />
          <View style={s.caption}>
            <Image source={battleCup} accessible={false} resizeMode="contain" style={s.cup} />
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={s.label}>
              {statusText}
            </Text>
          </View>
          <View style={s.track}>
            <SkinSurface kind="progress-track" corner={5} />
            <Animated.View style={[s.fill, { transform: [{ scaleX: fill }] }]}>
              <SkinSurface kind="progress-fill" corner={4} />
            </Animated.View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  launchFighter: { width: "22%", height: "80%", maxHeight: 280 },
  mirrored: { transform: [{ scaleX: -1 }] },
  launch: { ...StyleSheet.absoluteFill, backgroundColor: "#302039", zIndex: 1 },
  art: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  safe: { flex: 1, justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 18 },
  faceoff: { flex: 1, width: "100%", maxWidth: 1280, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  wordmark: { width: "44%", maxWidth: 560, height: "70%", maxHeight: 220 },
  loader: { width: "100%", maxWidth: 320, paddingHorizontal: 26, paddingTop: 10, paddingBottom: 12, gap: 5 },
  caption: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  cup: { width: 20, height: 20 },
  label: { color: "#fff0cf", fontWeight: "800", fontSize: 13, lineHeight: 18, flexShrink: 1 },
  track: { height: 10, backgroundColor: "transparent", borderRadius: 5, overflow: "hidden" },
  fill: { flex: 1, backgroundColor: "transparent", transformOrigin: "left center" },
});
