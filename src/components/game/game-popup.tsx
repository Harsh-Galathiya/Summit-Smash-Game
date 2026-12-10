import { useEffect, type ReactNode } from "react";
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { PodiumText as Text } from "./podium-text";
import { Button, UtilityButton } from "./podium-ui";
import { useGameLayout } from "./use-game-layout";
import type { ActionTone } from "./kit-action-face";
import { SkinSurface } from "./skin-surface";
import { IllustratedFrame } from "./illustrated-frame";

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
      <SkinSurface kind="panel-purple" corner={12} />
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
            <SkinSurface corner={10} />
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

export function GamePopup({ title, subtitle, children, actions, onClose, maxWidth = 480, crest }: {
  title: string; subtitle?: string; children?: ReactNode; actions?: ReactNode; onClose?: () => void; maxWidth?: number; crest?: ReactNode;
}) {
  const { width, height } = useGameLayout();
  const compact = height < 370;
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 0.94);

  useEffect(() => {
    if (!reduceMotion) {
      scale.set(withSpring(1, { damping: 18, stiffness: 280, mass: 0.7 }));
    }
  }, [reduceMotion, scale]);

  // Keep opacity at 1 from frame 1 so images load eagerly without gating visibility.
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const paddingHorizontal = compact ? 18 : 24;
  const topSpace = crest ? (compact ? 48 : 56) : (compact ? 18 : 22);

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
        <IllustratedFrame kind="popup-body" corner={compact ? 20 : 24} />
        {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
        {children ? <View style={[s.illustratedBody, compact && s.compactBody]}>{children}</View> : null}
        {actions ? <View style={s.illustratedActions}>{actions}</View> : null}
      </View>

      <View pointerEvents="box-none" style={[s.headerFloat, compact && s.compactHeaderFloat, crest ? (compact ? s.compactHeaderWithCrest : s.headerWithCrest) : null]}>
        {crest ? (
          <View pointerEvents="none" style={[s.crestBadge, compact && s.compactCrestBadge]}>
            <SkinSurface kind="button-gold" corner={16} />
            {crest}
          </View>
        ) : null}
        <View style={[s.titlePlaque, compact && s.compactPlaque]}>
          <IllustratedFrame kind="popup-header" corner={compact ? 14 : 17} />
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
  dimmed: { backgroundColor: "#1d0f28bf" },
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
    paddingHorizontal: 24, paddingVertical: 7, alignItems: "center", justifyContent: "center",
  },
  compactPlaque: { minHeight: 42, paddingHorizontal: 18, paddingVertical: 5 },
  illustratedTitle: {
    color: "#ffebb3", fontSize: 24, lineHeight: 28, fontWeight: "900", textAlign: "center",
    textShadowColor: "#210d30", textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 1,
    textTransform: "uppercase", letterSpacing: 0.4,
  },
  compactTitle: { fontSize: 20, lineHeight: 24 },
  closeCorner: { position: "absolute", top: -14, right: -10, zIndex: 10 },
  compactCloseCorner: { top: -12, right: -8 },
  subtitle: { color: "#694638", fontSize: 13, lineHeight: 17, fontWeight: "800", textAlign: "center" },
  illustratedBody: { gap: 8 },
  compactBody: { gap: 6 },
  illustratedActions: { gap: 6, paddingTop: 2 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  featureCard: { paddingHorizontal: 14, paddingVertical: 10, gap: 6 },
  stats: { flexDirection: "row", gap: 7 },
  stat: { flex: 1, minWidth: 0, alignItems: "center", padding: 6, gap: 3 },
  statLabelBand: { width: "100%", backgroundColor: "#c9822626", borderRadius: 5, paddingHorizontal: 4, paddingVertical: 2, alignItems: "center" },
  statValue: { color: "#40273c", fontSize: 19, lineHeight: 23, fontWeight: "900", fontVariant: ["tabular-nums"], maxWidth: "100%" },
  statLabel: { color: "#694638", fontSize: 10, lineHeight: 13, fontWeight: "900", textAlign: "center", textTransform: "uppercase" },
});
