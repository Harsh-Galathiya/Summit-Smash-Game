import { useCallback, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import { ProfileProvider, useProfile } from "@/game/podium/profile";
import { useFonts } from "expo-font";
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import { ImmersiveDisplay } from "@/components/game/immersive-display";
import { LaunchSplash } from "@/components/game/launch-splash";
import { StartupWarmup, totalAppImageCount } from "@/components/game/startup-warmup";

const font = { Podium: require("../../assets/fonts/Baloo2.ttf") };
const ink = "#302039";

if (Platform.OS !== "web") void SplashScreen.preventAutoHideAsync().catch(() => {});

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
      {ready ? <StartupWarmup profile={profile} onProgress={onAssetProgress} /> : null}
      {canMountRoutes ? (
        <View
          style={[styles.root, showLaunch && styles.concealed]}
          pointerEvents={showLaunch ? "none" : "auto"}
          accessibilityElementsHidden={showLaunch}
          importantForAccessibility={showLaunch ? "no-hide-descendants" : "auto"}
          aria-hidden={showLaunch}
        >
          <Stack screenOptions={{
            headerShown: false,
            statusBarHidden: true,
            navigationBarHidden: true,
            contentStyle: { backgroundColor: ink },
          }} />
        </View>
      ) : null}
      {showLaunch ? (
        <LaunchSplash
          profileReady={ready}
          fontReady={fontReady}
          assetsLoaded={assetProgress.loaded}
          assetsTotal={assetProgress.total}
          onReveal={hideNativeSplash}
          onComplete={onSplashComplete}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: ink },
  concealed: Platform.OS === "web" ? { visibility: "hidden" } : { opacity: 0 },
});
