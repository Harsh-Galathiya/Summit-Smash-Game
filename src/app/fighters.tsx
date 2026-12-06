import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Image } from "@/components/game/game-image";
import { FlatList, Platform, Pressable, StyleSheet, View } from "react-native";
import { ComponentSurface } from "@/components/game/component-surface";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Button, Screen } from "@/components/game/podium-ui";
import { useGameLayout } from "@/components/game/use-game-layout";
import { battleAvatars, battleFighters, battleFootAnchors } from "@/game/podium/battle-art";
import { heroes } from "@/game/podium/catalog";
import { menuArt } from "@/game/podium/menu-art";
import { useProfile } from "@/game/podium/profile";

type Hero = (typeof heroes)[number];

const cardGap = 8;
const arrowWidth = 38;
const arrowGap = 4;

export default function FightersScreen() {
  const { collection } = useLocalSearchParams<{ collection?: string }>();
  const { profile, chooseHero } = useProfile();
  const { width, height } = useGameLayout();
  const sideBySide = width >= 660 || (width >= 460 && width > height);
  const compact = height < 440;
  const hero = heroes.find((item) => item.id === profile.hero) ?? heroes[0];
  const owned = heroes.filter(item => profile.ownedHeroes.includes(item.id));
  const recordByShowcase = sideBySide && compact;
  const record = collection ? (
    <Text style={s.record}>{profile.wins} wins · {profile.battles} duels · {profile.streak} win streak</Text>
  ) : null;

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  return (
    <Screen title={collection ? "Fighter collection" : "Choose your fighter"} onBack={goBack} scrimColor="#1d132bc4">
      <View style={[s.layout, sideBySide && s.split, compact && s.compactGap]}>
        <View style={sideBySide && s.showcaseColumn}>
          <FighterShowcase key={hero.id} hero={hero} height={sideBySide ? undefined : Math.round(height * 0.38)} />
          {recordByShowcase ? record : null}
        </View>
        <View style={[s.console, sideBySide && !compact && s.wideConsole, compact && s.compactConsole]}>
          <View style={s.details}>
            <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[s.fighterName, compact && s.compactName]}>
              {hero.name}
            </Text>
            <Text style={s.tag}>{hero.tag}</Text>
          </View>
          <FighterRoster hero={hero} roster={owned} compact={compact} onSelect={(item) => chooseHero(item.id)} />
          <View style={s.footer}>
            {recordByShowcase ? null : record}
            <Button compact={compact} icon={collection ? undefined : "arenas"} onPress={collection ? goBack : () => router.push("/arenas")}>
              {collection ? "Done" : "Choose arena"}
            </Button>
          </View>
        </View>
      </View>
    </Screen>
  );
}

function FighterShowcase({ hero, height }: { hero: Hero; height?: number }) {
  const [portraitFailed, setPortraitFailed] = useState(false);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const stageSize = Math.min(bounds.width, bounds.height, 520);
  const fighterHeight = stageSize * 0.70;
  const stageBottom = (bounds.height - stageSize) / 2;
  const fighterBottom = stageBottom + stageSize * 0.16 - fighterHeight * (1 - battleFootAnchors[hero.id] / 370);

  return (
    <View
      style={[s.showcase, height === undefined ? s.wideShowcase : { height, maxHeight: 360 }]}
      onLayout={({ nativeEvent: { layout } }) => setBounds({ width: layout.width, height: layout.height })}
    >
      <Image
        source={menuArt.fighterShowcase}
        accessible={false}
        resizeMode="contain"
        fadeDuration={0}
        style={[s.stageImage, { width: stageSize, height: stageSize, bottom: stageBottom }]}
      />
      {portraitFailed ? <Text style={[s.portraitFallback, { bottom: fighterBottom + fighterHeight / 2 }]}>
        {hero.name}
      </Text> : <Image
        onError={() => setPortraitFailed(true)}
        source={battleFighters[hero.id]}
        accessible={false}
        resizeMode="contain"
        fadeDuration={0}
        style={[s.stageImage, { width: fighterHeight * 260 / 370, height: fighterHeight, bottom: fighterBottom }]}
      />}
    </View>
  );
}

function FighterRoster({ hero, roster, compact, onSelect }: { hero: Hero; roster: Hero[]; compact: boolean; onSelect: (item: Hero) => void }) {
  const list = useRef<FlatList<Hero>>(null);
  const [width, setWidth] = useState(0);
  const [offset, setOffset] = useState(0);
  const cardWidth = Math.min(compact ? 130 : 156, Math.max(96, Math.floor((width - cardGap) / 2)));
  const cardStep = cardWidth + cardGap;
  const contentWidth = roster.length * cardStep - cardGap;
  const overflow = contentWidth > width;
  const viewport = width - (overflow ? 2 * (arrowWidth + arrowGap) : 0);
  const maxOffset = Math.max(0, contentWidth - viewport);
  const canGoLeft = offset > 1;
  const canGoRight = offset < maxOffset - 1;
  const selectedIndex = roster.indexOf(hero);
  const firstVisibleIndex = selectedIndex * cardStep + cardWidth > viewport ? selectedIndex : undefined;

  function move(direction: -1 | 1) {
    const visibleCards = Math.max(1, Math.floor((viewport + cardGap) / cardStep));
    const target = Math.min(maxOffset, Math.max(0, offset + direction * visibleCards * cardStep));
    list.current?.scrollToOffset({ offset: target, animated: true });
  }

  return (
    <View style={s.roster}>
      <View style={s.rosterHeading}>
        <Text accessibilityRole="header" style={s.rosterTitle}>Roster</Text>
        <Text style={s.count}>{roster.length} fighters</Text>
      </View>
      <View style={s.rosterStrip} onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}>
        {viewport > 0 ? (
          <>
            {overflow ? <RosterArrow direction={-1} enabled={canGoLeft} onPress={() => move(-1)} /> : null}
            <FlatList
              ref={list}
              horizontal
              accessibilityLabel="Fighter roster"
              data={roster}
              extraData={hero.id}
              keyExtractor={(item) => item.id}
              initialScrollIndex={firstVisibleIndex}
              getItemLayout={(_, index) => ({ index, length: cardWidth, offset: index * cardStep })}
              ItemSeparatorComponent={FighterCardGap}
              contentContainerStyle={s.stripContent}
              showsHorizontalScrollIndicator={false}
              onScroll={({ nativeEvent }) => setOffset(nativeEvent.contentOffset.x)}
              scrollEventThrottle={32}
              renderItem={({ item }) => (
                <FighterCard hero={item} selected={hero.id === item.id} width={cardWidth} compact={compact} onPress={() => onSelect(item)} />
              )}
            />
            {overflow ? <RosterArrow direction={1} enabled={canGoRight} onPress={() => move(1)} /> : null}
          </>
        ) : null}
      </View>
    </View>
  );
}

function FighterCardGap() {
  return <View style={s.cardGap} />;
}

function RosterArrow({ direction, enabled, onPress }: { direction: -1 | 1; enabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={direction < 0 ? "Previous fighters" : "More fighters"}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      style={({ pressed }) => [s.arrow, !enabled && s.disabledArrow, pressed && s.pressedCard]}
    >
      <Text accessible={false} style={s.arrowText}>{direction < 0 ? "‹" : "›"}</Text>
    </Pressable>
  );
}

function FighterCard({ hero, selected, width, compact, onPress }: {
  hero: Hero; selected: boolean; width: number; compact: boolean; onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hero.name}
      accessibilityState={{ selected }}
      {...(Platform.OS === "web" ? { "aria-pressed": selected } : {})}
      onPress={onPress}
      style={({ pressed }) => [s.card, { width }, compact && s.compactCard, pressed && s.pressedCard]}
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, !selected && s.inactiveFrame]}>
        <ComponentSurface source={menuArt.fighterFrame} />
      </View>
      <Image source={battleAvatars[hero.id]} accessible={false} resizeMode="contain" fadeDuration={0} style={[s.avatar, compact && s.compactAvatar]} />
      <Text numberOfLines={2} style={[s.cardName, selected && s.selectedName]}>{hero.name}</Text>
      {selected ? <Text accessible={false} style={s.check}>✓</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  layout: { flex: 1, minHeight: 0, width: "100%", alignSelf: "center", maxWidth: 470, gap: 10 },
  split: { flexDirection: "row", alignItems: "stretch", maxWidth: 960, maxHeight: 490, marginVertical: "auto", gap: 22 },
  compactGap: { gap: 10 },
  showcase: { alignItems: "center", justifyContent: "center", minWidth: 0 },
  showcaseColumn: { flex: 1.04, minHeight: 0, minWidth: 0, gap: 2 },
  wideShowcase: { flex: 1, minHeight: 0 },
  stageImage: { position: "absolute" },
  portraitFallback: { position: "absolute", color: "#fff0d2", textAlign: "center", fontWeight: "900" },
  console: {
    flex: 1, minWidth: 0, minHeight: 0, padding: 18, gap: 13,
    borderWidth: 1, borderTopWidth: 2, borderColor: "#8f6075", borderTopColor: "#e4b46f", borderRadius: 17,
    backgroundColor: "#281c36f5",
  },
  wideConsole: { height: "100%", maxHeight: 360, alignSelf: "center" },
  compactConsole: { padding: 10, gap: 7 },
  details: { borderBottomWidth: 1, borderBottomColor: "#9b6e785e", paddingBottom: 6 },
  fighterName: { color: "#fff0d2", fontSize: 38, lineHeight: 42, fontWeight: "900" },
  compactName: { fontSize: 26, lineHeight: 28 },
  tag: { color: "#dcc1bd", fontSize: 14, lineHeight: 17 },
  roster: { flex: 1, minHeight: 0, gap: 3 },
  rosterHeading: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  rosterTitle: { color: "#ffdda0", fontSize: 17, lineHeight: 20, fontWeight: "900" },
  count: { color: "#dac4d7", fontSize: 13, lineHeight: 17 },
  rosterStrip: { flex: 1, minHeight: 0, flexDirection: "row", alignItems: "flex-start", gap: arrowGap },
  stripContent: { paddingVertical: 2, alignItems: "flex-start" },
  cardGap: { width: cardGap },
  arrow: {
    width: arrowWidth, height: 46, marginTop: 18, borderWidth: 1, borderColor: "#ad7f5e",
    borderRadius: 10, backgroundColor: "#4b2e4c", alignItems: "center", justifyContent: "center",
  },
  disabledArrow: { opacity: 0.38 },
  arrowText: { color: "#ffdda0", fontSize: 28, lineHeight: 30 },
  card: { minHeight: 116, paddingHorizontal: 10, paddingVertical: 11, alignItems: "center", justifyContent: "center", gap: 2 },
  compactCard: { minHeight: 82, paddingVertical: 5, paddingHorizontal: 8 },
  pressedCard: { transform: [{ scale: 0.97 }], opacity: 0.86 },
  inactiveFrame: { opacity: 0.72 },
  avatar: { height: 59, width: 59 },
  compactAvatar: { height: 42, width: 42 },
  cardName: { color: "#f4dfde", fontSize: 14, lineHeight: 15, fontWeight: "900", textAlign: "center" },
  selectedName: { color: "#ffe3ac" },
  check: {
    position: "absolute", right: 7, top: 7, width: 20, height: 20, borderRadius: 10,
    backgroundColor: "#ffd17d", color: "#382039", fontSize: 13, lineHeight: 20, textAlign: "center",
  },
  footer: { gap: 4 },
  record: { color: "#dac4d7", fontSize: 12, lineHeight: 15, textAlign: "center" },
});
