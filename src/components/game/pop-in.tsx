import { useEffect, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from "react-native-reanimated";

/** Cards bounce onto the screen one after another; `order` is the place in the row. Only the scale moves, so the layout stays put. */
export function PopIn({ order = 0, style, children }: { order?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const still = useReducedMotion();
  const scale = useSharedValue(still ? 1 : 0.82);
  useEffect(() => {
    if (!still) scale.set(withDelay(order * 55, withSpring(1, { damping: 15, stiffness: 210 })));
  }, [order, scale, still]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={[style, pop]}>{children}</Animated.View>;
}
