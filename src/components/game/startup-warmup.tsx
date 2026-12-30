import { useCallback, useEffect, useRef, useState } from "react";
import { Image } from "@/components/game/game-image";
import { StyleSheet, View, type ImageRequireSource } from "react-native";
import { battleAvatars } from "@/game/podium/battle-art";
import { cartoonArt, cartoonSlices } from "@/game/podium/cartoon-art";
import { arenas } from "@/game/podium/catalog";
import { mobileBadges, mobileIcons } from "@/game/podium/mobile-art";
import type { Profile } from "@/game/podium/profile-data";

const batchSize = 10;
const batchTimeoutMs = 3000;

/** What the home screen shows. The loading screen waits for these. */
function homeImages(profile?: Profile): ImageRequireSource[] {
  return [...new Set<ImageRequireSource>([
    arenas.find((arena) => arena.id === profile?.arena)?.image ?? arenas[0].image,
    battleAvatars[profile?.hero ?? "chai"],
    ...Object.values(mobileBadges),
    ...[mobileIcons.fighters, mobileIcons.battle, mobileIcons.help, mobileIcons.settings, mobileIcons.gift, mobileIcons.chevron],
    cartoonArt["icon-shop"], cartoonArt["icon-check"], cartoonArt.platform,
    ...(["panel-cream", "panel-purple", "tile-gold", "wallet", "utility", "button-gold", "progress-track", "progress-fill"] as const).flatMap((kind) => cartoonSlices[kind]),
  ])];
}

/**
 * The small pieces of the other screens, loaded while the player looks around. The large backgrounds and
 * fighter pictures are left out: they load when they are shown, and all of them at once would fill the memory.
 */
const laterImages = () => [...Object.values(battleAvatars), ...Object.values(cartoonArt), ...Object.values(cartoonSlices).flat()];

export const homeImageCount = homeImages().length;

export function StartupWarmup({
  profile,
  launched,
  onProgress,
}: {
  profile: Profile;
  launched: boolean;
  onProgress?: (loaded: number, total: number) => void;
}) {
  const [sources] = useState(() => [...new Set([...homeImages(profile), ...laterImages()])]);
  const [cursor, setCursor] = useState(0);
  const [batchLoaded, setBatchLoaded] = useState(0);
  const total = sources.length;
  const loaded = Math.min(homeImageCount, cursor + batchLoaded);

  useEffect(() => {
    onProgress?.(loaded, homeImageCount);
  }, [loaded, onProgress]);

  // Keep web routes lazy. Eagerly compiling all eight screens at startup opens
  // hundreds of image variants concurrently and can exhaust Windows file handles.
  // Only warm the small, visible artwork batches below.

  const advanceBatch = useCallback(() => {
    setBatchLoaded(0);
    setCursor((current) => (current < total ? current + batchSize : current));
  }, [total]);

  if (cursor >= total || (!launched && cursor >= homeImageCount)) return null;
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
