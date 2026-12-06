import { useEffect } from "react";
import { AppState, Platform } from "react-native";
import { NavigationBar } from "expo-navigation-bar";
import { lockAsync, OrientationLock } from "expo-screen-orientation";

export function ImmersiveDisplay() {
  useEffect(() => {
    const apply = () => {
      if (Platform.OS === "web") return;
      void lockAsync(OrientationLock.LANDSCAPE).catch(() => {});
      if (Platform.OS === "android") NavigationBar.setHidden(true);
    };
    apply();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") apply();
    });
    return () => subscription.remove();
  }, []);
  return Platform.OS === "android" ? <NavigationBar hidden style="light" /> : null;
}
