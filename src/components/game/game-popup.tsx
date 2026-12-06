import { type ReactNode } from "react";
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PodiumText as Text } from "./podium-text";
import { Button, UtilityButton } from "./podium-ui";
import { useGameLayout } from "./use-game-layout";

import { ComponentSurface } from "./component-surface";
import type { ActionTone } from "./kit-action-face";
import { SkinSurface } from "./skin-surface";
const sandstoneFrame = require("../../../assets/podium/lobby/sandstone-modal-frame.webp");
export function PopupAction(props: {
  children: string; icon?: string; secondary?: boolean; disabled?: boolean; tone?: ActionTone; onPress: () => void; style?: StyleProp<ViewStyle>;
}) {
  return <Button {...props} compact label={props.children} tone={props.disabled ? "gray" : props.tone ?? (props.secondary ? "plum" : "gold")} />;
}

export function PopupActionRow({ children }: { children: ReactNode }) {
  return <View style={s.actionRow}>{children}</View>;
}

export const popupRowAction = { flexGrow: 1, flexBasis: 124 } satisfies ViewStyle;

export function PopupStats({ stats }: { stats: readonly (readonly [label: string, value: number])[] }) {
  return (
    <View style={s.stats}>
      {stats.map(([label, value]) => (
        <View key={label} accessible accessibilityLabel={`${label}, ${value.toLocaleString()}`} style={s.stat}>
          <SkinSurface corner={9} />
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={s.statValue}>{value.toLocaleString()}</Text>
          <Text style={s.statLabel}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

export function GamePopup({ title, children, actions, onClose, maxWidth = 480, crest }: {
  title: string; children: ReactNode; actions?: ReactNode; onClose?: () => void; maxWidth?: number; crest?: ReactNode;
}) {
  const { width, height } = useGameLayout();
  const compact = height < 370;
  const paddingHorizontal = Math.round(Math.max(0, Math.min(maxWidth, width - 24)) * 0.15);

  return (
    <View accessibilityViewIsModal={!!crest} style={[s.illustratedFrame, compact && s.compactIllustratedFrame, { maxWidth, paddingHorizontal }]}>
      <ComponentSurface source={sandstoneFrame} />
      <View style={s.illustratedBanner}>
        {crest}
        <Text accessibilityRole="header" style={[s.illustratedTitle, onClose && s.titleWithClose]}>{title}</Text>
        {onClose ? <UtilityButton icon="close" label={"Close " + title} onPress={onClose} /> : null}
      </View>
      {children ? <View style={s.illustratedBody}>{children}</View> : null}
      {actions ? <View style={s.illustratedActions}>{actions}</View> : null}
    </View>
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
  dimmed: { backgroundColor: "#20142acf" },
  center: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8 },
  illustratedFrame: { width: "100%", paddingVertical: 48, gap: 8 },
  compactIllustratedFrame: { paddingVertical: 37, gap: 6 },
  illustratedBanner: { width: "100%", minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7 },
  illustratedTitle: { color: "#ffebb3", fontSize: 28, lineHeight: 31, fontWeight: "900", flexShrink: 1, textAlign: "center" },
  titleWithClose: { flex: 1, minWidth: 0, textAlign: "left" },
  illustratedBody: { gap: 6 },
  illustratedActions: { gap: 6 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  stats: { flexDirection: "row", gap: 6 },
  stat: { flex: 1, minWidth: 0, alignItems: "center", padding: 7 },
  statValue: { color: "#40273c", fontSize: 20, lineHeight: 23, fontWeight: "900", fontVariant: ["tabular-nums"], maxWidth: "100%" },
  statLabel: { color: "#694638", fontSize: 12, lineHeight: 15, fontWeight: "800", textAlign: "center" },
});


