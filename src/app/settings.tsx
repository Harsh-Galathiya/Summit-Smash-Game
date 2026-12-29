import { colors } from "@/game/podium/design-system";
import { router } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import { PodiumText as Text } from "@/components/game/podium-text";
import { PopupAction, PopupActionRow, popupRowAction } from "@/components/game/game-popup";
import { PopupScreen } from "@/components/game/popup-screen";
import { SkinSurface } from "@/components/game/skin-surface";
import { Image } from "@/components/game/game-image";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { useGameLayout } from "@/components/game/use-game-layout";
import { useProfile } from "@/game/podium/profile";

const controls = [
  { key: "sound", title: "Sounds", detail: "Bonks and boings" },
  { key: "music", title: "Music", detail: "Silly background tunes" },
  { key: "shake", title: "Screen shake", detail: "Big hits rock the view" },
  { key: "vibration", title: "Vibration", detail: "Phone buzzes on hits" },
] as const;

const difficulties = [
  { id: "easy", title: "Easy" },
  { id: "normal", title: "Normal" },
  { id: "hard", title: "Hard" },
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
              <SkinSurface />
              <View style={s.copy}>
                <Text style={s.title}>{title}</Text>
                <Text style={s.detail}>{detail}</Text>
              </View>
              <Image source={cartoonArt[enabled ? "toggle-on" : "toggle-off"]} loading="eager" accessible={false} resizeMode="contain" style={s.toggle} />
            </Pressable>
          );
        })}
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Rival skill" style={s.difficultyRow}>
        <Text style={[s.title, s.difficultyLabel]}>Rival skill</Text>
        {difficulties.map(({ id, title }) => {
          const selected = profile.difficulty === id;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              aria-checked={selected}
              onPress={() => update({ difficulty: id })}
              style={({ pressed }) => [s.difficulty, pressed && s.pressed]}
            >
              <SkinSurface kind={selected ? "button-gold" : "panel-cream"} />
              <Text style={s.title}>{title}</Text>
            </Pressable>
          );
        })}
      </View>
    </PopupScreen>
  );
}

const s = StyleSheet.create({
  controls: { gap: 8 },
  sideBySide: { flexDirection: "row", flexWrap: "wrap" },
  control: {
    minHeight: 56, paddingHorizontal: 12, paddingVertical: 7, gap: 10, flexDirection: "row", alignItems: "center",
  },
  half: { flexGrow: 1, flexBasis: "46%", minWidth: 0 },
  pressed: { opacity: 0.78 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: colors.ink, fontSize: 15, lineHeight: 18, fontWeight: "900" },
  detail: { color: colors.muted, fontSize: 12, lineHeight: 15, fontWeight: "700" },
  toggle: { width: 60, height: 30 },
  difficultyRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  difficultyLabel: { flex: 1 },
  difficulty: { minHeight: 44, minWidth: 84, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
});
