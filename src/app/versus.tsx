import { router } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Image } from "@/components/game/game-image";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Button, Screen } from "@/components/game/podium-ui";
import { SkinSurface } from "@/components/game/skin-surface";
import { Pressable } from "@/components/game/tap-pressable";
import { useGameLayout } from "@/components/game/use-game-layout";
import { battleAvatars, fighterPicture } from "@/game/podium/battle-art";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { heroes, heroName, type HeroId } from "@/game/podium/catalog";
import { colors } from "@/game/podium/design-system";
import { lobbyFighterArt } from "@/game/podium/lobby-outfits";
import { useProfile } from "@/game/podium/profile";
import { lookOf, type Look } from "@/game/podium/profile-data";

/** Two friends on one phone choose their fighters, one after the other. */
export default function VersusScreen() {
  const { profile, storageReady } = useProfile();
  const { width, height } = useGameLayout();
  const [picks, setPicks] = useState<[HeroId, HeroId]>(() => [profile.hero, profile.ownedHeroes.find((id) => id !== profile.hero)!]);
  const [side, setSide] = useState<0 | 1>(0);
  const compact = height < 440;
  const middle = Math.min(520, Math.max(304, width * 0.42));
  const figure = Math.min(height - (compact ? 128 : 190), ((Math.min(width, 1200) - middle - 56) / 2) * 1.35, 420);
  const other = (1 - side) as 0 | 1;

  function pick(id: HeroId) {
    // Player 1 chooses first, so the friend's suggestion makes room. Later the taken fighter is off the list.
    if (side === 0) setPicks(([mine, friend]) => [id, friend === id ? mine : friend]);
    else setPicks(([first]) => [first, id]);
  }
  const back = () => {
    if (side === 1) setSide(0);
    else if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  const next = () => {
    if (side === 0) setSide(1);
    else router.push({ pathname: "/arenas", params: { p1: picks[0], p2: picks[1] } });
  };

  return <Screen title="VS Friend" onBack={back} scrimColor="#1d132b8c">
    <View style={s.row}>
      <Corner side={0} hero={picks[0]} look={lookOf(picks[0], profile)} active={side === 0} height={figure} onPress={() => setSide(0)} />
      <View style={[s.middle, { width: middle }]}>
        <SkinSurface kind="panel-purple" corner={20} />
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[s.title, compact && s.titleCompact]}>Player {side + 1}, pick your fighter</Text>
        <View style={s.grid}>
          {heroes.map(({ id, name }) => {
            const locked = !profile.ownedHeroes.includes(id), taken = side === 1 && picks[other] === id, selected = picks[side] === id;
            const note = locked ? "Locked" : taken ? "Taken" : name;
            return <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${name}${locked ? ", locked" : taken ? ", taken by player 1" : ""}`}
              accessibilityState={{ selected, disabled: locked || taken }} disabled={locked || taken} onPress={() => pick(id)}
              style={({ pressed }) => [s.card, { height: compact ? 84 : Math.min(160, height * 0.2) }, pressed && s.pressed]}>
              <SkinSurface kind={selected ? "button-gold" : "panel-cream"} />
              <Image source={battleAvatars[id]} accessible={false} resizeMode="contain" fadeDuration={0} style={[s.avatar, (locked || taken) && s.dim]} />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[s.cardName, !compact && s.cardNameLarge, (locked || taken) && s.note]}>{note}</Text>
              {locked ? <Image source={cartoonArt["icon-lock"]} accessible={false} resizeMode="contain" style={s.lock} /> : null}
            </Pressable>;
          })}
        </View>
        <Button compact disabled={!storageReady} icon={side ? "arenas" : "next"} onPress={next}>{side ? "Choose arena" : "Next: Player 2"}</Button>
      </View>
      <Corner side={1} hero={picks[1]} look="classic" active={side === 1} height={figure} onPress={() => setSide(1)} />
    </View>
  </Screen>;
}

function Corner({ side, hero, look, active, height, onPress }: { side: 0 | 1; hero: HeroId; look: Look; active: boolean; height: number; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Player ${side + 1}: ${heroName(hero)}`} accessibilityState={{ selected: active }} onPress={onPress} style={[s.corner, !active && s.waiting]}>
    <Image source={lobbyFighterArt(hero, look)} accessible={false} resizeMode="contain" fadeDuration={0}
      style={{ height, width: height * fighterPicture.width / fighterPicture.height, transform: [{ scaleX: side ? -1 : 1 }] }} />
    <View style={s.plate}>
      <SkinSurface kind={active ? "button-gold" : "panel-purple"} />
      <Text style={[s.player, active && s.dark]}>PLAYER {side + 1}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={[s.heroName, active && s.dark]}>{heroName(hero)}</Text>
    </View>
  </Pressable>;
}

const s = StyleSheet.create({
  row: { flex: 1, minHeight: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  corner: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" },
  waiting: { opacity: 0.72 },
  plate: { width: "100%", maxWidth: 220, marginTop: -6, paddingHorizontal: 10, paddingTop: 5, paddingBottom: 7, alignItems: "center" },
  player: { color: colors.gold, fontSize: 12, lineHeight: 15, fontWeight: "900" },
  heroName: { color: colors.cream, fontSize: 15, lineHeight: 19, fontWeight: "900", textAlign: "center" },
  dark: { color: colors.ink },
  middle: { paddingHorizontal: 14, paddingVertical: 12, gap: 8 },
  title: { color: colors.cream, fontSize: 20, lineHeight: 26, fontWeight: "900", textAlign: "center" },
  titleCompact: { fontSize: 16, lineHeight: 20 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  card: { flexGrow: 1, flexBasis: "30%", minWidth: 0, alignItems: "center", paddingHorizontal: 3, paddingTop: 6, paddingBottom: 7 },
  avatar: { flex: 1, width: "100%", minHeight: 0 },
  cardName: { color: colors.ink, fontSize: 11, lineHeight: 14, fontWeight: "900", letterSpacing: -0.2, textAlign: "center" },
  cardNameLarge: { fontSize: 15, lineHeight: 19 },
  note: { color: colors.muted },
  dim: { opacity: 0.35 },
  lock: { position: "absolute", right: 6, top: 6, width: 18, height: 18 },
  pressed: { transform: [{ translateY: 2 }], opacity: 0.88 },
});
