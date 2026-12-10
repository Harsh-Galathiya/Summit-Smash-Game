import { menuArt } from "@/game/podium/menu-art";
import { ComponentSurface } from "./component-surface";
import { Pressable, StyleSheet, View } from "react-native";
import { LobbyGlyph } from "./lobby-artwork";
import { PodiumText as Text } from "./podium-text";

import { Image } from './game-image';
import { cartoonArt } from '@/game/podium/cartoon-art';
import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
export function DailyGiftCard({ claimed, coins, gems, onPress }: { claimed: boolean; coins: number; gems: number; onPress: () => void }) {
  const scale = useSharedValue(1);
  useEffect(() => { if(claimed) scale.set(withSequence(withTiming(1.08,{duration:120}),withTiming(1,{duration:200}))); },[claimed,scale]);
  const rewardStyle = useAnimatedStyle(() => ({transform:[{scale:scale.get()}]}));
  return <Pressable
    accessibilityRole="button"
    accessibilityLabel={claimed ? "Daily gift, claimed today" : `Daily gift, ${coins} coins${gems ? ` and ${gems} diamonds` : ""}`}
    onPress={onPress}
    style={({ pressed }) => [s.card, pressed && s.pressed]}
  >
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, claimed && s.claimedArt]}><ComponentSurface source={menuArt.gift} corner={13} /></View>
    <Animated.View pointerEvents="none" style={[s.artSpace,rewardStyle]}><Image source={cartoonArt.gift} accessible={false} resizeMode="contain" style={{width:'100%',height:38,opacity:claimed ? 0.6 : 1}} /></Animated.View>
    <View style={s.copy}>
      <Text style={s.title}>Daily gift</Text>
      <Text style={[s.reward, claimed && s.rewardClaimed]}>{claimed ? "Claimed today" : `+${coins} coins${gems ? ` · ${gems} diamonds` : ""}`}</Text>
    </View>
    <View style={s.indicator}><LobbyGlyph name={claimed ? "check" : "chevron"} color={claimed ? "#305d48" : "#694638"} size={14} /></View>
  </Pressable>;
}

const s = StyleSheet.create({
  card: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6 },
  artSpace: { width: "30%" },
  claimedArt: { opacity: .89 },
  copy: { flex: 1, minWidth: 0, zIndex: 1 },
  title: { color: "#40273c", fontSize: 16, lineHeight: 18, fontWeight: "900" },
  reward: { color: "#694638", fontSize: 12, lineHeight: 15, fontWeight: "800" },
  rewardClaimed: { color: "#305d48" },
  indicator: { zIndex: 1 },
  pressed: { opacity: .85, transform: [{ translateY: 2 }] },
});
