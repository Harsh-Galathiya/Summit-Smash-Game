import { colors } from "@/game/podium/design-system";
import type { ReactNode } from "react";
import { Image } from "@/components/game/game-image";
import { StyleSheet, View } from "react-native";
import { arenas } from "@/game/podium/catalog";
import { useProfile } from "@/game/podium/profile";
import { GamePopup, PopupViewport } from "./game-popup";

export function PopupScreen({ title, children, actions, onClose, maxWidth }: {
  title: string; children: ReactNode; actions?: ReactNode; onClose: () => void; maxWidth?: number;
}) {
  const { profile } = useProfile();
  const arena = arenas.find(a => a.id === profile.arena)!;
  return <View style={s.root}>
    <Image source={arena.image} loading="eager" resizeMode="cover" accessible={false} fadeDuration={0} style={s.background} />
    <PopupViewport dimmed>
      <GamePopup title={title} onClose={onClose} actions={actions} maxWidth={maxWidth}>{children}</GamePopup>
    </PopupViewport>
  </View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.night },
  background: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
});
