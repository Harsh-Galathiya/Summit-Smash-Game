import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function useGameLayout() {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = window.width - insets.left - insets.right;
  const height = window.height - insets.top - insets.bottom;
  return {
    width, height, insets,
    compact: height < 500,
    tight: height < 360 || width < 700,
    contentHeight: Math.max(160, height - 80),
  };
}
