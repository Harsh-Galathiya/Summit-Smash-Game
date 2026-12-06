import { useEffect, useRef, useState } from "react";
import { Image } from "@/components/game/game-image";
import { Platform, StyleSheet, View, type ImageRequireSource } from "react-native";
import { battleAvatars, battleCup, battleTerrain } from "@/game/podium/battle-art";
import { arenas } from "@/game/podium/catalog";
import { lobbyFighterArt } from "@/game/podium/lobby-outfits";
import { menuArt } from "@/game/podium/menu-art";
import { mobileBadges, mobileIcons } from "@/game/podium/mobile-art";
import type { Profile } from "@/game/podium/profile-data";

const batchSize = 6;
const batchTimeoutMs = 3500;

function startupImages(profile: Profile): ImageRequireSource[] {
  return [...new Set<ImageRequireSource>([
    arenas.find((arena) => arena.id === profile.arena)?.image ?? arenas[0].image,
    lobbyFighterArt(profile.hero, profile.outfit),
    battleAvatars[profile.hero], menuArt.platform, menuArt.profile, menuArt.gift,
    menuArt.match, menuArt.shortcut, mobileIcons.arenas, mobileIcons.fighters,
    mobileBadges.coin, mobileBadges.gem, mobileIcons.settings, mobileIcons.help, mobileIcons.battle,
    battleTerrain[profile.arena], battleCup,
  ])];
}

export function StartupWarmup({ profile }: { profile: Profile }) {
  const [sources] = useState(() => startupImages(profile));
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    // Fetch web route chunks without mounting screens or starting a battle.
    void Promise.allSettled([
      import("../../app/fighters"), import("../../app/arenas"), import("../../app/rewards"),
      import("../../app/battle"), import("../../app/shop"), import("../../app/profile"),
      import("../../app/settings"), import("../../app/help"),
    ]);
  }, []);

  if (cursor >= sources.length) return null;
  return (
    <ImageBatch
      key={cursor}
      sources={sources.slice(cursor, cursor + batchSize)}
      onComplete={() => setCursor((current) => current === cursor ? current + batchSize : current)}
    />
  );
}

function ImageBatch({ sources, onComplete }: { sources: ImageRequireSource[]; onComplete: () => void }) {
  const pending = useRef(new Set(sources));

  useEffect(() => {
    const timeout = setTimeout(onComplete, batchTimeoutMs);
    return () => clearTimeout(timeout);
  }, [onComplete]);

  // Match the asset and image renderer used by the real screens, including density variants.
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.preload}>
      {sources.map((source) => (
        <Image
          key={source}
          source={source}
          accessible={false}
          fadeDuration={0}
          style={s.image}
          onLoadEnd={() => {
            if (pending.current.delete(source) && pending.current.size === 0) onComplete();
          }}
        />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  preload: { position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" },
  image: { position: "absolute", width: 1, height: 1 },
});
