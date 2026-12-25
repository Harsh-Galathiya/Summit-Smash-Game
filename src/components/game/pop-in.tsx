import type { ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, { ReduceMotion, ZoomIn } from "react-native-reanimated";

/** Cards bounce onto the screen one after another; `order` is the place in the row. */
export function PopIn({ order = 0, style, children }: { order?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <Animated.View style={style}
    entering={ZoomIn.delay(order * 55).springify().damping(15).stiffness(210).withInitialValues({ transform: [{ scale: 0.82 }] }).reduceMotion(ReduceMotion.System)}>
    {children}
  </Animated.View>;
}
