import { colors } from "@/game/podium/design-system";
import { StyleSheet, View } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import { useProfile } from "@/game/podium/profile";
import { PodiumText as Text } from "./podium-text";

export function SaveStatus() {
  const { storageError, storageReady, retryStorage } = useProfile();
  if (!storageError) return null;
  const pending = storageError === "Saving progress." || storageError === "Loading saved progress.";
  return <View style={styles.notice}>
    <Text accessibilityLiveRegion="polite" style={[styles.message, styles.description]}>{storageError}</Text>
    {!pending ? <Pressable accessibilityRole="button" onPress={retryStorage} style={styles.action}>
      <Text style={styles.message}>{storageReady ? "Retry save" : "Retry loading"}</Text>
    </Pressable> : null}
  </View>;
}

const styles = StyleSheet.create({
  notice: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, backgroundColor: colors.night, borderRadius: 8, gap: 8 },
  message: { color: colors.cream, fontSize: 13 },
  description: { flex: 1 },
  action: { marginLeft: "auto", minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
});
