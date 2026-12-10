import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { PodiumText as Text } from "@/components/game/podium-text";
import { PopupAction, PopupActionRow, PopupFeatureCard, popupRowAction } from "@/components/game/game-popup";
import { PopupScreen } from "@/components/game/popup-screen";
import { SkinSurface } from "@/components/game/skin-surface";
import { Image } from "@/components/game/game-image";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { useGameLayout } from "@/components/game/use-game-layout";
import { useProfile } from "@/game/podium/profile";

const controls = [
  { key: "shake", title: "Screen shake", detail: "Camera shake on cup impacts" },
  { key: "vibration", title: "Vibration", detail: "Haptic feedback on hits" },
] as const;

export default function SettingsScreen() {
  const { profile, update } = useProfile();
  const { width } = useGameLayout();
  const close = () => router.canGoBack() ? router.back() : router.replace("/");

  return (
    <PopupScreen title="Settings" maxWidth={500} onClose={close} actions={
      <PopupActionRow>
        <PopupAction secondary icon="help" style={popupRowAction} onPress={() => router.push("/help")}>How to play</PopupAction>
        <PopupAction style={popupRowAction} onPress={close}>Done</PopupAction>
      </PopupActionRow>
    }>
      <View style={[s.controls, width >= 490 && s.sideBySide]}>
        {controls.map(({ key, title, detail }) => {
          const enabled = profile[key];
          return (
            <Pressable
              key={key}
              accessibilityRole="switch"
              accessibilityLabel={`${title}, ${enabled ? "on" : "off"}`}
              accessibilityState={{ checked: enabled }}
              aria-checked={enabled}
              onPress={() => update({ [key]: !enabled })}
              style={({ pressed }) => [s.control, width >= 490 && s.half, pressed && s.pressed]}
            >
              <SkinSurface corner={12} />
              <View style={s.copy}>
                <Text style={s.title}>{title}</Text>
                <Text style={s.detail}>{detail}</Text>
              </View>
              <Image source={cartoonArt[enabled ? "toggle-on" : "toggle-off"]} loading="eager" accessible={false} resizeMode="contain" style={s.toggle} />
            </Pressable>
          );
        })}
      </View>
      <PopupFeatureCard style={s.tipCard}>
        <Image source={cartoonArt["icon-help"]} accessible={false} resizeMode="contain" style={s.tipIcon} />
        <Text style={s.tipText}>Drag back on the arena to aim, or use Angle and Power controls. Tap forward to cancel.</Text>
      </PopupFeatureCard>
    </PopupScreen>
  );
}

const s = StyleSheet.create({
  controls: { gap: 8 },
  sideBySide: { flexDirection: "row" },
  control: {
    minHeight: 64, paddingHorizontal: 12, paddingVertical: 10, gap: 10, flexDirection: "row", alignItems: "center",
  },
  half: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.78 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: "#493044", fontSize: 15, lineHeight: 18, fontWeight: "900" },
  detail: { color: "#694638", fontSize: 12, lineHeight: 15, fontWeight: "700" },
  toggle: { width: 60, height: 30 },
  tipCard: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  tipIcon: { width: 22, height: 22 },
  tipText: { flex: 1, color: "#fff0d2", fontSize: 12, lineHeight: 16, fontWeight: "700" },
});
