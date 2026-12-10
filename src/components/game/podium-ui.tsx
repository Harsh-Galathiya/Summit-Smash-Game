import { PodiumText as Text } from "@/components/game/podium-text";
import { memo, useState, type ReactNode } from "react";
import { Image } from "@/components/game/game-image";
import {
  
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { arenas, heroes, type HeroId } from "@/game/podium/catalog";
import { useProfile } from "@/game/podium/profile";
import { mobileIcons, mobileBadges } from "@/game/podium/mobile-art";
import { SkinSurface } from "./skin-surface";
import { ComponentSurface } from "./component-surface";
import { KitActionFace, type ActionTone } from "./kit-action-face";
import { finalArt } from "@/game/podium/final-art";
import { battleFighters, battleAvatars } from "@/game/podium/battle-art";
import { gameTheme } from '@/game/podium/design-system';
import { IllustratedFrame } from './illustrated-frame';

export const palette = {
  ink: gameTheme.colors.ink,
  cream: gameTheme.colors.cream,
  muted: gameTheme.colors.muted,
  gold: gameTheme.colors.gold,
  violet: gameTheme.colors.purple,
};
export const Fighter = memo(function Fighter({ hero, width = 180, height = 240, flip = false, avatar = false }: {
  hero: HeroId;
  width?: number;
  height?: number;
  flip?: boolean;
  avatar?: boolean;
}) {
  return <Image source={avatar ? battleAvatars[hero] : battleFighters[hero]} accessibilityLabel={heroes.find(item => item.id === hero)?.name} resizeMode="contain" fadeDuration={0} style={{ width, height, transform: [{ scaleX: flip ? -1 : 1 }] }} />;
});
export function Icon({ name, size = 30 }: { name: string; size?: number }) {
  const [failedSource, setFailedSource] = useState<number>();
  const source = name === "next" ? mobileIcons.back : mobileIcons[name as keyof typeof mobileIcons] ?? mobileIcons.battle;
  if (failedSource === source && (name === "back" || name === "next")) {
    return <Text style={{ fontSize: size, color: palette.ink }}>{name === "back" ? "‹" : "›"}</Text>;
  }
  return <Image source={source} loading="eager" onError={() => setFailedSource(source)} accessible={false} resizeMode="contain" style={{ width: size, height: size, transform: name === "next" ? [{ scaleX: -1 }] : undefined }} />;
}
export function UtilityButton({ icon, label, onPress, disabled, style }: { icon: string; label: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} onPress={onPress} disabled={disabled} style={[ui.utility, disabled && ui.disabled, style]}>
    {({ pressed }) => <>
      <ComponentSurface source={finalArt[disabled ? "utility-disabled" : pressed ? "utility-pressed" : "utility-normal"]} />
      <View pointerEvents="none" style={{ opacity: disabled ? 0.45 : 1, transform: [{ translateY: pressed ? 1 : -1 }] }}><Icon name={icon} size={26} /></View>
    </>}
  </Pressable>;
}
export function Badge({ kind, size = 30 }: { kind: keyof typeof mobileBadges; size?: number }) {
  return <Image source={mobileBadges[kind]} accessible={false} resizeMode="contain" style={{ width: size, height: size }} />;
}
export function Button({
  children,
  onPress,
  icon,
  secondary,
  disabled,
  style,
  label,
  compact = false,
  tone,
}: {
  children: ReactNode;
  onPress?: () => void;
  icon?: string;
  secondary?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  label?: string;
  compact?: boolean;
  tone?: ActionTone;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      onPress={onPress}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        ui.button,
        compact && { minHeight: 48, paddingVertical: 6, paddingHorizontal: 12 },
        secondary && ui.secondary,
        tone && ui.artworkButton,
        disabled && ui.disabled,
        focused && ui.focused,
        pressed && ui.pressed,
        style,
      ]}
    >
      {({pressed}) => <>
        <KitActionFace tone={disabled ? 'gray' : tone ?? (secondary ? 'blue' : 'gold')} pressed={pressed} />
        {icon ? <Icon name={icon} size={compact ? 24 : 30} /> : null}
        <Text style={[ui.buttonText, compact && { fontSize: 14 }, (disabled || (tone ? tone !== 'gold' : secondary)) && ui.lightButtonText]}>{children}</Text>
      </>}
    </Pressable>
  );
}
export function Panel({
  children,
  style,
  contentStyle,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const { width, height } = useWindowDimensions();
  const compact = width > height && height < 500;
  return (
    <View style={[ui.panel, style]}>
      <SkinSurface />
      <View style={[ui.panelContent, compact && { padding: 16, gap: 8 }, contentStyle]}>{children}</View>
    </View>
  );
}
export function GameScreenHeader({ title, onBack, compact = false, inset = true }: {
  title: string; onBack: () => void; compact?: boolean; inset?: boolean;
}) {
  return <View style={[ui.heading, compact && ui.headingCompact, !inset && ui.headingFlush]}>
    <View style={[ui.headingBack, { left: inset ? 20 : 0, top: inset ? compact ? 6 : 12 : 0 }]}>
      <UtilityButton icon="back" onPress={onBack} label="Back" />
    </View>
    <View style={[ui.headingPlate, compact && ui.headingPlateCompact]}>
      <IllustratedFrame kind="name-plate" corner={14} />
      <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} maxFontSizeMultiplier={1.3} style={[ui.headingText, compact && ui.headingTextCompact]}>{title}</Text>
    </View>
  </View>;
}
export function Screen({
  title,
  children,
  onBack,
  scrimColor,
}: {
  title: string;
  children: ReactNode;
  onBack: () => void;
  scrimColor?: string;
}) {
  const { profile } = useProfile();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  return (
    <View style={ui.screen}>
      <Image
        source={arenas.find((a) => a.id === profile.arena)!.image}
        resizeMode="cover"
        style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
      />
      <View style={[StyleSheet.absoluteFill, ui.scrim, scrimColor && { backgroundColor: scrimColor }]} />
      <SafeAreaView style={ui.safe}>
        <GameScreenHeader title={title} onBack={onBack} compact={wide && height < 500} />
        <View style={ui.content}>
          {children}
        </View>
      </SafeAreaView>
    </View>
  );
}
const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#30213d" },
  scrim: { backgroundColor: "#33243f55" },
  safe: { flex: 1 },
  heading: {
    height: 72,
    alignItems: "center",
    justifyContent: "center",
  },
  headingCompact: { height: 60 },
  headingFlush: { height: 48 },
  headingBack: { position: "absolute" },
  headingPlate: { width: "42%", maxWidth: 380, minWidth: 260, height: 48, paddingHorizontal: 20, alignItems: "center", justifyContent: "center" },
  headingPlateCompact: { height: 44, maxWidth: 320 },
  headingText: {
    color: gameTheme.colors.cream,
    fontSize: 24,
    fontWeight: "900",
    textShadowColor: "#493044",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 1,
    textAlign: "center",
    textTransform: "uppercase",
  },
  headingTextCompact: { fontSize: 22 },
  back: { width: 48, minHeight: 48, paddingHorizontal: 6, gap: 0 },
  utility: { width: 48, height: 48, minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center", backgroundColor: "transparent", borderRadius: 11 },
  content: { flex: 1, minHeight: 0, paddingHorizontal: 16, paddingBottom: 12, gap: 10, width: "100%", maxWidth: 1200, alignSelf: "center" },
  panel: {
    backgroundColor: "transparent",
    borderRadius: 18,
    overflow: "hidden",
  },
  panelContent: { padding: 22, gap: 12 },
  button: {
    minHeight: 54,
    borderRadius: 13,
    borderWidth: 0,
    backgroundColor: "transparent",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 20,
    overflow: "hidden",
  },
  buttonText: {
    fontSize: 19,
    fontWeight: "900",
    color: palette.ink,
    flexShrink: 1,
    textAlign: "center",
  },
  secondary: { backgroundColor: "transparent" },
  lightButtonText: { color: "#fff9e7", textShadowColor: "#26182c", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  artworkButton: { backgroundColor: "transparent", borderRadius: 24, overflow: "visible" },
  pressed: { transform: [{ translateY: 2 }, { scale: 0.97 }], opacity: 0.95 },
  disabled: { opacity: 0.7 },
  focused: { outlineColor: "#754386", outlineWidth: 2, outlineOffset: 1, outlineStyle: "solid" },
});
