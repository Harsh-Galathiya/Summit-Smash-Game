import { useCallback, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View, type ViewStyle } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { ProfileProvider, useProfile } from "@/game/podium/profile";
import { useFonts } from "expo-font";
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import { ImmersiveDisplay } from "@/components/game/immersive-display";
import { prepareFighters } from "@/components/game/fighter-wardrobe";
import { Launched } from "@/components/game/launched";
import { LaunchSplash } from "@/components/game/launch-splash";
import { heroes } from "@/game/podium/catalog";
import { SoundDirector } from "@/components/game/sound-director";
import { StartupWarmup, totalAppImageCount } from "@/components/game/startup-warmup";

const font = { Podium: require("../../assets/fonts/Baloo2.ttf") };
const ink = "#302039";

/** Building a 3D fighter takes about as long as this many pictures. */
const fighterWeight = 25;
/** The game opens without the remaining 3D fighters if they take longer than this. */
const fighterTimeoutMs = 9000;

if (Platform.OS !== "web") {
  void SplashScreen.preventAutoHideAsync().catch(() => {});
  SplashScreen.setOptions({ duration: 300, fade: true });
}

export const unstable_settings = { anchor: "index" };

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ProfileProvider>
          <Startup />
        </ProfileProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Startup() {
  const { profile, ready } = useProfile();
  const [fontLoaded, fontError] = useFonts(font);
  const fontReady = fontLoaded || !!fontError;
  const pathname = usePathname();
  const [splashFinished, setSplashFinished] = useState(false);
  const [assetProgress, setAssetProgress] = useState({ loaded: 0, total: totalAppImageCount });
  const [fightersReady, setFightersReady] = useState(0);
  const first = useRef(profile.hero);
  useEffect(() => { first.current = profile.hero; }, [profile.hero]);
  useEffect(() => {
    if (!ready) return;
    const count = (now: number) => setFightersReady((old) => Math.max(old, now));
    const timeout = setTimeout(() => count(heroes.length), fighterTimeoutMs);
    void prepareFighters(first.current, count).then(() => clearTimeout(timeout));
    return () => clearTimeout(timeout);
  }, [ready]);
  const progress = (Math.min(assetProgress.loaded, assetProgress.total) + fightersReady * fighterWeight) / (assetProgress.total + heroes.length * fighterWeight);
  const onSplashComplete = useCallback(() => setSplashFinished(true), []);
  const onAssetProgress = useCallback((loaded: number, total: number) => {
    setAssetProgress((current) =>
      current.loaded === loaded && current.total === total ? current : { loaded, total },
    );
  }, []);
  const hideNativeSplash = useCallback(() => {
    if (Platform.OS !== "web") void SplashScreen.hideAsync().catch(() => {});
  }, []);

  // Mount the lobby behind the splash, but leave deep-linked screens inactive until the handoff.
  const canMountRoutes = ready && (splashFinished || (pathname === "/" && fontReady));
  const showLaunch = !ready || !splashFinished;

  return (
    <View style={styles.root}>
      <ImmersiveDisplay />
      <StatusBar style="light" hidden />
      {ready ? <SoundDirector active={splashFinished} /> : null}
      {ready ? <StartupWarmup profile={profile} onProgress={onAssetProgress} /> : null}
      {canMountRoutes ? (
        <View
          style={[styles.root, showLaunch && styles.concealed]}
          pointerEvents={showLaunch ? "none" : "auto"}
          accessibilityElementsHidden={showLaunch}
          importantForAccessibility={showLaunch ? "no-hide-descendants" : "auto"}
          aria-hidden={showLaunch}
        >
          <Launched value={splashFinished}>
            <Stack screenOptions={{
              headerShown: false,
              statusBarHidden: true,
              navigationBarHidden: true,
              animation: "fade",
              contentStyle: { backgroundColor: ink },
            }} />
          </Launched>
        </View>
      ) : null}
      {showLaunch ? (
        <LaunchSplash
          booted={ready && fontReady}
          progress={progress}
          onReveal={hideNativeSplash}
          onComplete={onSplashComplete}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ink },
  // `visibility` is web-only: it keeps the covered lobby out of keyboard focus. On a phone the lobby is
  // really drawn behind the splash, so its 3D view is warm by the time the splash fades.
  concealed: (Platform.OS === "web" ? { visibility: "hidden" } : {}) as ViewStyle,
});
