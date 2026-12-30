import { colors } from "@/game/podium/design-system";
import { memo, useEffect } from "react";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";
import { StyleSheet, View } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import { Image } from "@/components/game/game-image";
import { cartoonArt } from "@/game/podium/cartoon-art";
import type { HeroId } from "@/game/podium/catalog";
import { powerArt } from "@/game/podium/power-art";
import { powerHits, powers } from "@/game/podium/powers";
import { specials, type SpecialId, type ThrowId } from "@/game/podium/specials";
import { PodiumText as Text } from "./podium-text";
import { SkinSurface } from "./skin-surface";

export function SpecialIcon({ id, size = 34 }: { id: SpecialId; size?: number }) {
  return <Image source={cartoonArt[`special-${id}`]} accessible={false} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }} />;
}

/** Screen readers pass over what is not shown. */
export const outOfSight = (hidden: boolean) => ({ accessibilityElementsHidden: hidden, importantForAccessibility: hidden ? "no-hide-descendants" : "auto" } as const);

/** The power of the fighter's weapon. Three dots fill with every hit; when full, the button jumps for joy. */
function PowerChip({ hero, charge, selected, hidden, onPick }: { hero: HeroId; charge: number; selected: boolean; hidden: boolean; onPick: (id: ThrowId) => void }) {
  const ready = charge >= powerHits, still = useReducedMotion(), pulse = useSharedValue(0);
  useEffect(() => {
    if (!ready || selected || still || hidden) return;
    pulse.set(withRepeat(withTiming(1, { duration: 420, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => { pulse.set(0); };
  }, [ready, selected, still, hidden, pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + pulse.get() * 0.09 }] }));
  const { name, label, detail } = powers[hero];
  return (
    <Animated.View style={style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}: ${detail}${ready ? "" : `. ${charge} of ${powerHits} hits`}`}
        accessibilityState={{ selected, disabled: !ready }}
        disabled={!ready}
        onPress={() => onPick("power")}
        style={({ pressed }) => [s.chip, pressed && s.pressed]}
      >
        <SkinSurface kind={selected ? "button-gold" : "panel-purple"} />
        <Image source={powerArt[hero]} accessible={false} resizeMode="contain" fadeDuration={0} style={[s.powerIcon, !ready && s.asleep]} />
        {ready ? <Text maxFontSizeMultiplier={1.1} style={[s.name, !selected && s.readyName]}>{label}</Text> : (
          <View style={s.dots}>{Array.from({ length: powerHits }, (_, i) => <View key={i} style={[s.dot, i < charge && s.dotOn]} />)}</View>
        )}
      </Pressable>
    </Animated.View>
  );
}

/** One-use trick throws, beside the player so the thumb reaches them before a pull. */
export const SpecialPicker = memo(function SpecialPicker({ selected, onPick, hero, charge, right = false, hidden = false, ...available }: Record<SpecialId, boolean> & {
  selected: ThrowId | null;
  onPick: (id: ThrowId) => void;
  hero: HeroId;
  charge: number;
  /** Beside a friend who throws from the right. */
  right?: boolean;
  /** Kept ready but out of sight between turns: making these buttons again takes slow phones a fifth of a second. */
  hidden?: boolean;
}) {
  return (
    <View pointerEvents={hidden ? "none" : "box-none"} {...outOfSight(hidden)} style={[s.column, right && s.right, hidden && s.hidden]}>
      <PowerChip hero={hero} charge={charge} selected={selected === "power"} hidden={hidden} onPick={onPick} />
      {specials.map(({ id, name, detail }) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityLabel={detail}
          accessibilityState={{ selected: selected === id, disabled: !available[id] }}
          disabled={!available[id]}
          onPress={() => onPick(id)}
          style={({ pressed }) => [s.chip, !available[id] && s.used, pressed && s.pressed]}
        >
          <SkinSurface kind={selected === id ? "button-gold" : "panel-cream"} />
          <SpecialIcon id={id} size={30} />
          <Text maxFontSizeMultiplier={1.1} style={s.name}>{available[id] ? name : "Used"}</Text>
        </Pressable>
      ))}
    </View>
  );
});

const s = StyleSheet.create({
  column: { position: "absolute", left: 10, top: 68, gap: 4 },
  right: { left: "auto", right: 10 },
  hidden: { opacity: 0 },
  chip: { width: 64, height: 56, alignItems: "center", justifyContent: "center", paddingBottom: 2 },
  name: { color: colors.ink, fontSize: 12, lineHeight: 15, fontWeight: "900" },
  powerIcon: { width: 36, height: 34 },
  asleep: { opacity: 0.6 },
  readyName: { color: "#ffd23f" },
  dots: { height: 15, flexDirection: "row", alignItems: "center", gap: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: "#b79ac9", backgroundColor: "#3a2145" },
  dotOn: { borderColor: "#fff0a8", backgroundColor: "#ffb21f" },
  used: { opacity: 0.45 },
  pressed: { opacity: 0.74 },
});
