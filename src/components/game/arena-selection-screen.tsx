import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { Pressable } from "@/components/game/tap-pressable";
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { FadeIn, FadeOut, ReduceMotion, ZoomIn, useReducedMotion } from 'react-native-reanimated';
import { router, useLocalSearchParams } from 'expo-router';
import { arenas, friendFighters, type ArenaId } from '@/game/podium/catalog';
import { colors } from '@/game/podium/design-system';
import { cartoonArt } from '@/game/podium/cartoon-art';
import { useProfile } from '@/game/podium/profile';
import { Image } from './game-image';
import { PodiumText as Text } from './podium-text';
import { Button, GameScreenHeader, UtilityButton } from './podium-ui';
import { SkinSurface } from './skin-surface';
import { useGameLayout } from './use-game-layout';

type Arena = (typeof arenas)[number];
const enter = FadeIn.duration(180).reduceMotion(ReduceMotion.System);
// A new arena pops up like a postcard.
const postcard = ZoomIn.springify().damping(15).stiffness(230).withInitialValues({ transform: [{ scale: 0.86 }] }).reduceMotion(ReduceMotion.System);
const exit = FadeOut.duration(100).reduceMotion(ReduceMotion.System);
const highlight = FadeIn.duration(100).reduceMotion(ReduceMotion.System);
const cardGap = 8;

function SelectedBadge({ small = false, label = 'Highlighted arena' }: { small?: boolean; label?: string }) {
  return <View accessible accessibilityLabel={label} style={[s.badge, small && s.smallBadge]}>
    <SkinSurface kind="utility" corner={small ? 8 : 10} />
    <Image source={cartoonArt['icon-check']} accessible={false} resizeMode="contain" style={small ? s.smallCheck : s.check} />
  </View>;
}
function ArenaPreview({ arena, saved, width, compact }: { arena: Arena; saved: boolean; width: number; compact: boolean }) {
  return <View style={[s.preview, { width, height: width * 9 / 16 }]}>
    <View style={s.previewWindow}>
      <SkinSurface kind="panel-cream" />
      <Animated.View key={arena.id} entering={postcard} exiting={exit} style={s.previewImage}>
        <Image source={arena.image} resizeMode="contain" accessibilityLabel={`${arena.name} arena preview`} style={s.fill} />
      </Animated.View>
    </View>
    <SkinSurface kind="frame-selected" corner={compact ? 20 : 26} />
    {saved && <SelectedBadge label="Current arena" />}
    <View style={[s.previewName, compact && s.previewNameCompact]}><SkinSurface kind="panel-purple" />
      <Text accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.3} style={[s.previewNameText, compact && s.previewNameTextCompact]}>{arena.name}</Text>
    </View>
  </View>;
}
const ArenaCard = memo(function ArenaCard({ arena, active, width, height, onChoose }: {
  arena: Arena; active: boolean; width: number; height: number; onChoose: (id: ArenaId) => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Preview ${arena.name}`} accessibilityState={{ selected: active }} aria-selected={active}
    onPress={() => onChoose(arena.id)} style={({ pressed }) => [s.card, { width, height }, pressed && s.pressed]}>
    <View style={s.cardWindow}><Image source={arena.image} accessible={false} resizeMode="cover" style={s.fill} /></View>
    <Animated.View key={active ? 'active' : 'normal'} entering={highlight} pointerEvents="none" style={s.cardFrame}>
      <SkinSurface kind={active ? 'frame-selected' : 'frame-card'} />
    </Animated.View>
    {active && <SelectedBadge small />}
    <View style={s.cardName}><SkinSurface kind={active ? "panel-purple" : "panel-cream"} corner={active ? 11 : 12} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} maxFontSizeMultiplier={1.25} style={[s.cardNameText, !active && s.cardNameInactive]}>{arena.name}</Text>
    </View>
  </Pressable>;
});
function CardSeparator() { return <View style={{ width: cardGap }} />; }
function ArenaCardList({ chosen, onChoose, height, cardWidth }: { chosen: ArenaId; onChoose: (id: ArenaId) => void; height: number; cardWidth: number }) {
  const list = useRef<FlatList<Arena>>(null);
  const previousIndex = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const index = arenas.findIndex(arena => arena.id === chosen);
  useEffect(() => {
    if (width <= 0) return;
    const contentWidth = arenas.length * (cardWidth + cardGap) - cardGap;
    const offset = Math.max(0, Math.min(contentWidth - width, index * (cardWidth + cardGap) - (width - cardWidth) / 2));
    list.current?.scrollToOffset({ offset, animated: previousIndex.current !== null && previousIndex.current !== index && !reduceMotion });
    previousIndex.current = index;
  }, [index, width, cardWidth, reduceMotion]);
  return <View style={{ height: height + 4 }} onLayout={({ nativeEvent: { layout } }) => setWidth(layout.width)}>
    <FlatList ref={list} horizontal data={arenas} extraData={chosen} keyExtractor={arena => arena.id} showsHorizontalScrollIndicator={false}
      ItemSeparatorComponent={CardSeparator} contentContainerStyle={s.cardList} initialNumToRender={8} windowSize={3}
      getItemLayout={(_, itemIndex) => ({ length: cardWidth + cardGap, offset: itemIndex * (cardWidth + cardGap), index: itemIndex })}
      renderItem={({ item }) => <ArenaCard arena={item} active={item.id === chosen} width={cardWidth} height={height} onChoose={onChoose} />} />
  </View>;
}
export function ArenaSelectionScreen() {
  const { selection, ...friends } = useLocalSearchParams<{ selection?: string; p1?: string; p2?: string }>();
  const fighters = friendFighters(friends);
  const { profile, update, storageReady } = useProfile();
  const [chosen, setChosen] = useState<ArenaId>(profile.arena);
  const [previewRowHeight, setPreviewRowHeight] = useState(0);
  const { width, height } = useGameLayout();
  const compact = height < 440;
  const index = Math.max(0, arenas.findIndex(arena => arena.id === chosen));
  const arena = arenas[index];
  // On short phones fit the complete landmark, rather than stretching a wide matte.
  const previewWidth = Math.min(Math.min(width, 1440) * 0.58, Math.max(180, width - 160), previewRowHeight > 16 ? Math.min(420, previewRowHeight - 16) * 16 / 9 : width * 0.58);
  // All six arenas fit side by side, so none is hidden past the edge.
  const cardWidth = Math.max(94, Math.min(compact ? 160 : 224, Math.floor((Math.min(width, 1440) - (compact ? 32 : 48) - cardGap * (arenas.length - 1)) / arenas.length)));
  const choose = useCallback((id: ArenaId) => setChosen(id), []);
  const move = (step: number) => setChosen(arenas[(index + step + arenas.length) % arenas.length].id);
  const goBack = () => router.canGoBack() ? router.back() : router.replace('/');
  const confirm = () => {
    update({ arena: chosen });
    if (selection) router.dismissTo('/');
    else if (fighters) router.replace({ pathname: '/battle', params: { p1: fighters[0], p2: fighters[1] } });
    else router.replace('/battle');
  };
  return <View style={s.screen}>
    <Animated.View key={arena.id} entering={enter} style={StyleSheet.absoluteFill}><Image source={arena.image} resizeMode="cover" accessible={false} style={s.fill} /></Animated.View>
    <View pointerEvents="none" style={s.scrim} />
    <SafeAreaView style={s.safe}>
      <Animated.View entering={enter} style={[s.content, compact && s.contentCompact]}>
        <GameScreenHeader title="CHOOSE ARENA" onBack={goBack} compact={compact} inset={false} />
        <View style={s.previewRow} onLayout={({ nativeEvent: { layout } }) => setPreviewRowHeight(layout.height)}>
          <UtilityButton icon="previous" label="Previous arena" onPress={() => move(-1)} disabled={arenas.length < 2} />
          <ArenaPreview arena={arena} saved={profile.arena === chosen} width={previewWidth} compact={compact} />
          <UtilityButton icon="next" label="Next arena" onPress={() => move(1)} disabled={arenas.length < 2} />
        </View>
        <ArenaCardList chosen={chosen} onChoose={choose} height={compact ? 64 : 104} cardWidth={cardWidth} />
        <View style={s.actionRow}><Button compact={compact} disabled={!storageReady} icon={selection ? undefined : 'battle'} label={`${selection ? 'Select' : 'Battle in'} ${arena.name}`} onPress={confirm} style={s.battleButton}>
          {selection ? 'Select arena' : 'Battle'}
        </Button></View>
      </Animated.View>
    </SafeAreaView>
  </View>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#30213d' }, fill: { width: '100%', height: '100%' }, scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#24152e80' }, safe: { flex: 1 },
  content: { flex: 1, minHeight: 0, gap: 12, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12, maxWidth: 1440, width: '100%', alignSelf: 'center' }, contentCompact: { gap: 8, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8 },


  previewRow: { flex: 1, minHeight: 88, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 16, paddingBottom: 16 }, preview: { height: '100%', maxHeight: 420 }, previewWindow: { position: 'absolute', top: 7, bottom: 7, left: 7, right: 7, borderRadius: 10, overflow: 'hidden' }, previewImage: { ...StyleSheet.absoluteFill },
  previewName: { position: 'absolute', bottom: -16, left: '18%', right: '18%', minHeight: 40, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 6 }, previewNameCompact: { left: '6%', right: '6%', minHeight: 32, paddingVertical: 4 }, previewNameText: { color: colors.cream, fontSize: 20, lineHeight: 26, fontWeight: '900', textAlign: 'center' }, previewNameTextCompact: { fontSize: 16, lineHeight: 24 },
  badge: { position: 'absolute', right: 12, top: 12, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }, smallBadge: { right: 6, top: 4, width: 24, height: 24 }, check: { width: 24, height: 24 }, smallCheck: { width: 18, height: 18 },
  cardList: { paddingBottom: 4 }, card: { paddingBottom: 4 }, cardFrame: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 16 }, cardWindow: { position: 'absolute', top: 6, left: 6, right: 6, bottom: 22, borderRadius: 8, overflow: 'hidden' }, cardName: { position: 'absolute', left: 0, right: 0, bottom: 0, minHeight: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 4 }, cardNameText: { color: colors.cream, fontSize: 12, lineHeight: 16, fontWeight: '900', textAlign: 'center' },
  cardNameInactive: { color: colors.ink },
  actionRow: { alignItems: 'center' }, battleButton: { minWidth: 240, maxWidth: 360, width: '36%' }, pressed: { transform: [{ translateY: 2 }], opacity: 0.9 },
});
