import { useCallback, useEffect, useRef, useState } from "react";
import { Image } from "@/components/game/game-image";
import { StyleSheet, View, type ImageRequireSource } from "react-native";
import { arenaUiSlices } from "@/game/podium/arena-ui-art";
import {
  battleAvatars,
  battleBackdrops,
  battleCup,
  battleFighterParts,
  battleFighters,
  battleHudArt,
  battlePauseCrest,
  battleTerrain,
} from "@/game/podium/battle-art";
import { cartoonArt, cartoonSlices } from "@/game/podium/cartoon-art";
import { arenas } from "@/game/podium/catalog";
import { allLobbyOutfits, lobbyFighterArt } from "@/game/podium/lobby-outfits";
import { menuArt } from "@/game/podium/menu-art";
import { mobileBadges, mobileIcons } from "@/game/podium/mobile-art";
import { popupUiSlices } from "@/game/podium/popup-ui-art";
import type { Profile } from "@/game/podium/profile-data";

const batchSize = 10;
const batchTimeoutMs = 3000;

export function allAppImages(profile?: Profile): ImageRequireSource[] {
  const priority = profile
    ? [
        arenas.find((arena) => arena.id === profile.arena)?.image ?? arenas[0].image,
        lobbyFighterArt(profile.hero, profile.outfit),
        battleAvatars[profile.hero],
        battleTerrain[profile.arena],
      ]
    : [];

  return [
    ...new Set<ImageRequireSource>([
      ...priority,
      ...Object.values(menuArt),
      ...Object.values(mobileIcons),
      ...Object.values(mobileBadges),
      ...Object.values(battleBackdrops),
      ...Object.values(battleTerrain),
      ...Object.values(battleFighters),
      ...Object.values(battleFighterParts.chai),
      ...Object.values(battleFighterParts.rival),
      ...Object.values(battleAvatars),
      ...Object.values(battleHudArt),
      battleCup,
      battlePauseCrest,
      ...allLobbyOutfits,
      ...Object.values(cartoonArt),
      ...Object.values(cartoonSlices).flat(),
      ...Object.values(popupUiSlices).flat(),
      ...Object.values(arenaUiSlices).flat(),
    ]),
  ];
}

export const totalAppImageCount = allAppImages().length;

export function StartupWarmup({
  profile,
  onProgress,
}: {
  profile: Profile;
  onProgress?: (loaded: number, total: number) => void;
}) {
  const [sources] = useState(() => allAppImages(profile));
  const [cursor, setCursor] = useState(0);
  const [batchLoaded, setBatchLoaded] = useState(0);
  const total = sources.length;
  const loaded = Math.min(total, cursor + batchLoaded);

  useEffect(() => {
    onProgress?.(loaded, total);
  }, [loaded, total, onProgress]);

  // Keep web routes lazy. Eagerly compiling all eight screens at startup opens
  // hundreds of image variants concurrently and can exhaust Windows file handles.
  // Only warm the small, visible artwork batches below.

  const advanceBatch = useCallback(() => {
    setBatchLoaded(0);
    setCursor((current) => (current < total ? current + batchSize : current));
  }, [total]);

  if (cursor >= total) return null;
  return (
    <ImageBatch
      key={cursor}
      sources={sources.slice(cursor, cursor + batchSize)}
      onBatchProgress={setBatchLoaded}
      onComplete={advanceBatch}
    />
  );
}

function ImageBatch({
  sources,
  onBatchProgress,
  onComplete,
}: {
  sources: ImageRequireSource[];
  onBatchProgress: (count: number) => void;
  onComplete: () => void;
}) {
  const pending = useRef(new Set(sources));
  const finished = useRef(false);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onBatchProgress(sources.length);
    onComplete();
  }, [onBatchProgress, onComplete, sources.length]);

  useEffect(() => {
    const timeout = setTimeout(finish, batchTimeoutMs);
    return () => clearTimeout(timeout);
  }, [finish]);

  // Match the asset and image renderer used by the real screens, including density variants.
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.preload}>
      {sources.map((source) => (
        <Image
          key={source}
          source={source}
          loading="eager"
          accessible={false}
          fadeDuration={0}
          style={s.image}
          onLoadEnd={() => {
            if (finished.current) return;
            if (pending.current.delete(source)) {
              onBatchProgress(sources.length - pending.current.size);
              if (pending.current.size === 0) finish();
            }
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
