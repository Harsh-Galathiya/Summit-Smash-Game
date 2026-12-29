import { colors } from "@/game/podium/design-system";
import { useEffect, type ReactNode } from "react";
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { PodiumText as Text } from "./podium-text";
import { Button, UtilityButton } from "./podium-ui";
import { useGameLayout } from "./use-game-layout";
import type { ActionTone } from "./kit-action-face";
import { SkinSurface } from "./skin-surface";
import { TitleRibbon } from "./title-ribbon";

export function PopupAction(props: {
  children: string; icon?: string; secondary?: boolean; disabled?: boolean; tone?: ActionTone; onPress: () => void; style?: StyleProp<ViewStyle>;
}) {
  return <Button {...props} compact label={props.children} tone={props.disabled ? "gray" : props.tone ?? (props.secondary ? "blue" : "gold")} />;
}

export function PopupActionRow({ children }: { children: ReactNode }) {
  return <View style={s.actionRow}>{children}</View>;
}

export const popupRowAction = { flexGrow: 1, flexBasis: 124 } satisfies ViewStyle;

export function PopupFeatureCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.featureCard, style]}>
      <SkinSurface kind="panel-purple" />
      {children}
    </View>
  );
}

export function PopupStats({ stats }: { stats: readonly (readonly [label: string, value: number | string])[] }) {
  return (
    <View style={s.stats}>
      {stats.map(([label, value]) => {
        const display = typeof value === "number" ? value.toLocaleString() : value;
        return (
          <View key={label} accessible accessibilityLabel={`${label}, ${display}`} style={s.stat}>
            <SkinSurface />
            <View style={s.statLabelBand}>
              <Text numberOfLines={1} style={s.statLabel}>{label}</Text>
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={s.statValue}>{display}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function GamePopup({ title, subtitle, children, actions, onClose, maxWidth = 480, crest: badge }: {
  title: string; subtitle?: string; children?: ReactNode; actions?: ReactNode; onClose?: () => void; maxWidth?: number; crest?: ReactNode;
}) {
  const { width, height } = useGameLayout();
  const compact = height < 370;
  // On a phone the badge would cover the battle's turn sign, so it needs a taller screen.
  const crest = height >= 460 ? badge : null;
  // Tablets show the same window larger instead of a small one in the middle.
  const zoom = Math.max(1, Math.min(1.45, height / 560, width / 720));
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 0.94);

  useEffect(() => {
    if (!reduceMotion) {
      scale.set(withSpring(1, { damping: 18, stiffness: 280, mass: 0.7 }));
    }
  }, [reduceMotion, scale]);

  // Keep opacity at 1 from frame 1 so images load eagerly without gating visibility.
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() * zoom }] }));
  const paddingHorizontal = compact ? 18 : 24;
  // The crown needs room above the title, which short screens do not have.
  const crowned = !badge && height >= 390;
  const topSpace = crest ? (compact ? 48 : 56) : crowned ? 40 : compact ? 18 : 22;

  return (
    <Animated.View
      role="dialog"
      aria-modal
      accessibilityLabel={title}
      accessibilityViewIsModal
      style={[
        s.shell,
        { maxWidth: Math.min(maxWidth, width - 28), marginTop: topSpace, marginRight: onClose ? 8 : 0 },
        popStyle,
      ]}
    >
      <View style={[s.illustratedFrame, compact && s.compactIllustratedFrame, { paddingHorizontal }]}>
        <SkinSurface corner={compact ? 20 : 24} />
        {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
        {children ? <View style={[s.illustratedBody, compact && s.compactBody]}>{children}</View> : null}
        {actions ? <View style={s.illustratedActions}>{actions}</View> : null}
      </View>

      <View pointerEvents="box-none" style={[s.headerFloat, compact && s.compactHeaderFloat, crest ? (compact ? s.compactHeaderWithCrest : s.headerWithCrest) : null]}>
        {crest ? (
          <View pointerEvents="none" style={[s.crestBadge, compact && s.compactCrestBadge]}>
            <SkinSurface kind="tile-gold" />
            {crest}
          </View>
        ) : null}
        <View style={[s.titlePlaque, compact && s.compactPlaque]}>
          <TitleRibbon size={compact ? 42 : 48} crowned={crowned} />
          <Text
            accessibilityRole="header"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.72}
            style={[s.illustratedTitle, compact && s.compactTitle]}
          >
            {title}
          </Text>
        </View>
      </View>

      {onClose ? (
        <View style={[s.closeCorner, compact && s.compactCloseCorner]}>
          <UtilityButton icon="close" label={"Close " + title} onPress={onClose} />
        </View>
      ) : null}
    </Animated.View>
  );
}

export function PopupViewport({ children, dimmed = false }: { children: ReactNode; dimmed?: boolean }) {
  return (
    <SafeAreaView style={[s.viewport, dimmed && s.dimmed]}>
      <ScrollView style={s.viewport} contentContainerStyle={s.center} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  viewport: { flex: 1 },
  dimmed: { backgroundColor: "#1d0f28a0" },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 6 },
  shell: { width: "100%", alignItems: "center" },
  illustratedFrame: { width: "100%", paddingTop: 38, paddingBottom: 20, gap: 9 },
  compactIllustratedFrame: { paddingTop: 32, paddingBottom: 15, gap: 7 },
  headerFloat: { position: "absolute", top: -20, left: 42, right: 42, alignItems: "center", zIndex: 5 },
  compactHeaderFloat: { top: -16, left: 38, right: 38 },
  headerWithCrest: { top: -56 },
  compactHeaderWithCrest: { top: -48 },
  crestBadge: {
    width: 52, height: 52, marginBottom: -14, zIndex: 6,
    alignItems: "center", justifyContent: "center", padding: 6,
  },
  compactCrestBadge: { width: 44, height: 44, marginBottom: -11, padding: 5 },
  titlePlaque: {
    minWidth: "74%", maxWidth: "100%", minHeight: 48,
    paddingHorizontal: 52, paddingTop: 5, paddingBottom: 8, alignItems: "center", justifyContent: "center",
  },
  compactPlaque: { minHeight: 42, paddingHorizontal: 44, paddingTop: 4, paddingBottom: 6 },
  illustratedTitle: {
    color: "#ffebb3", fontSize: 22, lineHeight: 26, fontWeight: "900", textAlign: "center",
    textShadowColor: "#210d30", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
    textTransform: "uppercase", letterSpacing: 0.4,
  },
  compactTitle: { fontSize: 20, lineHeight: 24 },
  closeCorner: { position: "absolute", top: -14, right: -10, zIndex: 10 },
  compactCloseCorner: { top: -12, right: -8 },
  subtitle: { color: colors.muted, fontSize: 13, lineHeight: 17, fontWeight: "800", textAlign: "center" },
  illustratedBody: { gap: 8 },
  compactBody: { gap: 6 },
  illustratedActions: { gap: 6, paddingTop: 2 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  featureCard: { paddingHorizontal: 14, paddingVertical: 10, gap: 6 },
  stats: { flexDirection: "row", gap: 7 },
  stat: { flex: 1, minWidth: 0, alignItems: "center", padding: 6, gap: 3 },
  statLabelBand: { width: "100%", backgroundColor: "#c9822626", borderRadius: 5, paddingHorizontal: 4, paddingVertical: 2, alignItems: "center" },
  statValue: { color: colors.ink, fontSize: 19, lineHeight: 23, fontWeight: "900", fontVariant: ["tabular-nums"], maxWidth: "100%" },
  statLabel: { color: colors.muted, fontSize: 12, lineHeight: 15, fontWeight: "900", textAlign: "center", textTransform: "uppercase" },
});
