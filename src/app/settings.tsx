import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { PodiumText as Text } from "@/components/game/podium-text";
import { PopupAction, PopupActionRow, popupRowAction } from "@/components/game/game-popup";
import { PopupScreen } from "@/components/game/popup-screen";
import { SkinSurface } from "@/components/game/skin-surface";
import { LobbyGlyph } from "@/components/game/lobby-artwork";
import { useGameLayout } from "@/components/game/use-game-layout";
import { useProfile } from "@/game/podium/profile";

const controls = [
  { key: "shake", title: "Screen shake", detail: "Shake the arena on impact" },
  { key: "vibration", title: "Vibration", detail: "Feel direct and splash hits" },
] as const;

export default function SettingsScreen() {
  const { profile, update } = useProfile();
  const { width } = useGameLayout();
  const close = () => router.canGoBack() ? router.back() : router.replace("/");

  return (
    <PopupScreen title="Settings" onClose={close} actions={
      <PopupActionRow>
        <PopupAction secondary icon="help" style={popupRowAction} onPress={() => router.push("/help")}>How to play</PopupAction>
        <PopupAction style={popupRowAction} onPress={close}>Done</PopupAction>
      </PopupActionRow>
    }>
      <View style={[s.controls, width >= 490 && s.sideBySide]}>
        {controls.map(({ key, title, detail }) => (
          <Pressable
            key={key}
            accessibilityRole="switch"
            accessibilityLabel={title}
            accessibilityState={{ checked: profile[key] }}
            aria-checked={profile[key]}
            onPress={() => update({ [key]: !profile[key] })}
            style={({ pressed }) => [s.control, width >= 490 && s.half, pressed && s.pressed]}
          >
            <SkinSurface corner={12} />
            <View style={s.copy}>
              <Text style={s.title}>{title}</Text>
              <Text style={s.detail}>{detail}</Text>
            </View>
            <View style={[s.status, profile[key] && s.on]}>
              {profile[key] ? <LobbyGlyph name="check" size={15} color="#f0ffc2" /> : null}
              <Text style={s.statusText}>{profile[key] ? "On" : "Off"}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </PopupScreen>
  );
}

const s = StyleSheet.create({
  controls: { gap: 8 },
  sideBySide: { flexDirection: "row" },
  control: {
    minHeight: 61, padding: 8, gap: 5, flexDirection: "row", alignItems: "center",
  },
  half: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.75 },
  copy: { flex: 1, minWidth: 0 },
  title: { color: "#493044", fontSize: 15, lineHeight: 18, fontWeight: "900" },
  detail: { color: "#694638", fontSize: 12, lineHeight: 15 },
  status: { minWidth: 42, borderRadius: 14, borderWidth: 1, borderColor: "#bf965a", paddingVertical: 4, paddingHorizontal: 3, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 1, backgroundColor: "#694052" },
  on: { backgroundColor: "#467323" },
  statusText: { color: "#fff5de", fontSize: 12, fontWeight: "900" },
});

