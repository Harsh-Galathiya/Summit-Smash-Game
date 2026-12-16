import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { Image } from "./game-image";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";

export function DailyGiftCard({
  claimed,
  coins,
  gems,
  onPress,
}: {
  claimed: boolean;
  coins: number;
  gems: number;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (claimed) scale.set(withSequence(withTiming(1.08, { duration: 120 }), withTiming(1, { duration: 200 })));
  }, [claimed, scale]);
  const rewardStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={claimed ? "Daily gift, claimed today" : `Daily gift, ${coins} coins${gems ? ` and ${gems} diamonds` : ""}`}
      onPress={onPress}
      style={({ pressed }) => [s.card, pressed && s.pressed]}
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, claimed && s.claimedArt]}>
        <SkinSurface kind={claimed ? "panel-cream" : "reward-today"} corner={14} />
      </View>
      <Animated.View pointerEvents="none" style={[s.artSpace, rewardStyle]}>
        <Image
          source={cartoonArt.gift}
          accessible={false}
          resizeMode="contain"
          style={[s.giftIcon, claimed && s.giftClaimed]}
        />
      </Animated.View>
      <View style={s.copy}>
        <Text style={s.title}>Daily gift</Text>
        <Text numberOfLines={1} style={[s.reward, claimed && s.rewardClaimed]}>
          {claimed ? "Claimed today" : `+${coins} coins${gems ? ` · +${gems}` : ""}`}
        </Text>
      </View>
      <Image
        source={cartoonArt[claimed ? "icon-check" : "icon-chevron"]}
        accessible={false}
        resizeMode="contain"
        style={s.indicator}
      />
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 11, paddingVertical: 6 },
  artSpace: { width: 40, height: 38, alignItems: "center", justifyContent: "center" },
  giftIcon: { width: 38, height: 38 },
  giftClaimed: { opacity: 0.62 },
  claimedArt: { opacity: 0.92 },
  copy: { flex: 1, minWidth: 0, zIndex: 1 },
  title: { color: "#40273c", fontSize: 16, lineHeight: 18, fontWeight: "900" },
  reward: { color: "#8c3d08", fontSize: 12, lineHeight: 15, fontWeight: "900" },
  rewardClaimed: { color: "#2d5537" },
  indicator: { width: 16, height: 16, zIndex: 1 },
  pressed: { opacity: 0.88, transform: [{ translateY: 2 }] },
});
