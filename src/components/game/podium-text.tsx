import { Text, type TextProps } from "react-native";
export function PodiumText({ style, ...props }: TextProps) {
  return <Text {...props} style={[{ fontFamily: "Podium", includeFontPadding: false }, style]} />;
}
