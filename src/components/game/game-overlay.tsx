import { useEffect, useRef, type ReactNode } from "react";
import { BackHandler, Modal, Platform, StyleSheet } from "react-native";
import Animated, { FadeIn, ReduceMotion } from "react-native-reanimated";

/**
 * A popup over the whole screen. On Android a Modal is a window of its own, which brings back the navigation
 * bar and makes the picture narrower, so there the popup is part of the screen. Put it last in a full-size view.
 */
export function GameOverlay({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => { close.current(); return true; });
    return () => subscription.remove();
  }, []);
  if (Platform.OS !== "android") return (
    <Modal visible transparent animationType="fade" statusBarTranslucent supportedOrientations={["landscape-left", "landscape-right", "portrait"]} onRequestClose={onClose}>
      {children}
    </Modal>
  );
  return <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} accessibilityViewIsModal style={s.cover}>{children}</Animated.View>;
}

const s = StyleSheet.create({ cover: { ...StyleSheet.absoluteFill, zIndex: 20 } });
