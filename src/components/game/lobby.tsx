import { menuArt } from "@/game/podium/menu-art";
import { useEffect, useRef } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { router } from "expo-router";
import { Image } from "@/components/game/game-image";
import { Pressable, StyleSheet, View, type ImageRequireSource } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { arenas, heroes } from "@/game/podium/catalog";
import { battleFootAnchors } from "@/game/podium/battle-art";
import { lobbyFighterArt } from "@/game/podium/lobby-outfits";
import { mobileBadges, mobileIcons } from "@/game/podium/mobile-art";
import { localDay, useProfile } from "@/game/podium/profile";
import { dailyBonusView } from "@/game/podium/profile-data";
import { DailyGiftCard } from "./daily-gift-card";
import { LobbyBattleFace, LobbyFighterFace, LobbyGlyph, LobbyShopIcon } from "./lobby-artwork";
import { ComponentSurface } from "./component-surface";
import { LobbyButtonFace } from "./lobby-button-face";
import { LobbyProfileCard } from "./lobby-profile-card";
import { PodiumText as Text } from "./podium-text";
import { SaveStatus } from "./save-status";
import { useGameLayout } from "./use-game-layout";

const fightersRoute = "/fighters?collection=1";
const compactBalance = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

function KitIcon({ source, size }: { source: ImageRequireSource; size: number }) {
  return <Image accessible={false} fadeDuration={0} source={source} resizeMode="contain" style={{ width: size, height: size }} />;
}

function Counter({ icon, value, label }: { icon: "coin" | "gem"; value: number; label: string }) {
  const previous = useRef(value);
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (previous.current !== value) pulse.set(withSequence(withTiming(1.06,{duration:120}),withTiming(1,{duration:180})));
    previous.current = value;
  },[value,pulse]);
  const pulseStyle = useAnimatedStyle(() => ({transform:[{scale:pulse.get()}]}));
  const exact = value.toLocaleString();
  const display = value >= 100_000 ? compactBalance.format(value) : exact;
  return <Animated.View accessible accessibilityLabel={exact + " " + label} style={[s.counter,pulseStyle]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}><LobbyButtonFace kind={icon === "coin" ? "coins" : "gems"} /></View>
    <View style={s.counterContent}>
      <KitIcon source={mobileBadges[icon]} size={20} />
      <Text style={s.counterText} numberOfLines={1}>{display}</Text>
    </View>
  </Animated.View>;
}

function HeaderButton({ kind, label, onPress }: { kind: "help" | "settings"; label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [s.headerButton, pressed && s.pressed]}>
    {({ pressed }) => <>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}><LobbyButtonFace kind={kind} pressed={pressed} /></View>
      <View style={s.railContent}><KitIcon source={mobileIcons[kind]} size={25} /></View>
    </>}
  </Pressable>;
}

function RailButton({ item, compact, onPress }: { item: "Fighters" | "Shop"; compact: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={item === "Fighters" ? "Choose fighter" : "Open shop"} onPress={onPress} style={({ pressed }) => [s.railButton, compact && s.railButtonShort, pressed && s.pressed]}>
    <ComponentSurface source={menuArt.shortcut} corner={12} />
    <View style={s.railContent}>
      {item === "Fighters" ? <KitIcon source={mobileIcons.fighters} size={compact ? 24 : 28} /> : <LobbyShopIcon />}
      <Text style={s.railLabel}>{item}</Text>
    </View>
  </Pressable>;
}

export default function Lobby() {
  const { profile, rewardDate, storageError, storageReady } = useProfile();
  const { width, height } = useGameLayout();
  const arena = arenas.find(a => a.id === profile.arena)!;
  const hero = heroes.find(h => h.id === profile.hero)!;
  const { claimed, reward } = dailyBonusView(profile, localDay(rewardDate));
  const stacked = width < 520 && height > width;
  const compact = height < 410;
  const shortLandscape = !stacked && height < 330;
  const gutter = width < 760 ? 12 : 24;
  const contentWidth = Math.min(1360, width) - 2 * gutter;
  const columnGap = compact ? 8 : 14;
  const actionWidth = Math.min(300, Math.max(164, contentWidth * (compact ? .265 : .29)));
  const stageWidth = Math.max(56, stacked ? contentWidth : contentWidth - actionWidth * 2 - columnGap * 2);
  const pickerHeight = compact ? 48 : 52;
  const stageBudget = height - (stacked ? 474 : 86 + pickerHeight) - (storageError ? 48 : 0);
  // Allow for the platform below the sprite before picking the fighter size.
  const figureHeight = Math.max(42, Math.min(440, stageBudget / 1.16, stageWidth / .72));
  const figureWidth = figureHeight * .72;
  const platformWidth = Math.min(stageWidth, Math.max(64, figureWidth * 1.32));
  const platformHeight = platformWidth * .25;
  const footLift = platformHeight * .67;
  const classic = profile.hero === "scout" || profile.outfit === "classic";
  const spriteWidth = classic ? 260 : 112;
  const spriteHeight = classic ? 370 : 144;
  const spriteScale = Math.min(figureWidth / spriteWidth, figureHeight / spriteHeight);
  const spriteCenter = profile.hero === "scout" ? 130 : profile.hero === "chai" ? (classic ? 113 : 49) : (classic ? 115 : 49.5);
  const spriteSole = classic ? battleFootAnchors[profile.hero] : profile.hero === "chai" ? 137 : 138;
  const spriteX = (spriteWidth / 2 - spriteCenter) * spriteScale;
  const spriteY = (figureHeight - spriteHeight * spriteScale) / 2 + (spriteHeight - spriteSole) * spriteScale;

  return <View style={s.root}>
    <View pointerEvents="none" style={s.background}>
      <Image source={arena.image} accessible={false} resizeMode="cover" fadeDuration={0} style={s.backgroundImage} />
      <View style={s.backgroundShade} />
    </View>
    <SafeAreaView style={s.safe}>
      <View style={[s.content, { paddingHorizontal: gutter }]}>
        <View style={s.top}>
          <LobbyProfileCard hero={profile.hero} wins={profile.wins} onPress={() => router.push("/profile")} />
          <View style={s.headerControls}>
            <View style={s.wallet}>
              <Counter icon="coin" value={profile.coins} label="coins" />
              <Counter icon="gem" value={profile.gems} label="diamonds" />
            </View>
            <HeaderButton kind="help" label="How to play" onPress={() => router.push("/help")} />
            <HeaderButton kind="settings" label="Settings" onPress={() => router.push("/settings")} />
          </View>
        </View>

        <View style={[s.main, { columnGap }, stacked && s.stacked]}>
          <View style={[s.rail, { width: stacked ? "100%" : actionWidth }, stacked && s.railStacked]}>
            <View style={[s.railActions, (stacked || shortLandscape) && s.railActionsStacked, shortLandscape && s.railActionsShort]}>
              <RailButton item="Fighters" compact={shortLandscape} onPress={() => router.push(fightersRoute)} />
              <RailButton item="Shop" compact={shortLandscape} onPress={() => router.push("/shop")} />
            </View>
            <View style={s.giftSlot}><DailyGiftCard claimed={claimed} coins={reward.coins} gems={reward.gems} onPress={() => router.push("/rewards")} /></View>
          </View>

          <View style={[s.stage, stacked && s.stackedStage]}>
            <View style={[s.figure, { height: figureHeight + footLift, paddingBottom: footLift }]}>
              <View pointerEvents="none" style={[s.platform, { width: platformWidth, height: platformHeight }]}>
                <Image source={menuArt.platform} accessible={false} resizeMode="contain" fadeDuration={0} style={s.platformImage} />
              </View>
              <Image source={lobbyFighterArt(profile.hero, profile.outfit)} accessible={false} resizeMode="contain" fadeDuration={0} style={{ width: figureWidth, height: figureHeight, transform: [{ translateX: spriteX }, { translateY: spriteY }] }} />
            </View>
            <View style={[s.fighterPicker, { minHeight: pickerHeight }]}>
              <View pointerEvents="none" style={StyleSheet.absoluteFill}><LobbyFighterFace /></View>
              <Text style={s.fighterName} numberOfLines={1}>{hero.name}</Text>
            </View>
          </View>

          <View style={[s.actions, { width: stacked ? "100%" : actionWidth }]}>
            <Pressable accessibilityRole="button" accessibilityLabel={"Change arena, currently " + arena.name} onPress={() => router.push("/arenas?selection=1")} style={({ pressed }) => [s.arena, { minHeight: compact ? 58 : 68 }, pressed && s.pressed]}>
              <ComponentSurface source={menuArt.match} corner={13} />
              <View style={s.arenaContent}>
                <KitIcon source={mobileIcons.arenas} size={compact ? 26 : 38} />
                <View style={s.copy}><Text style={s.arenaCaption}>CHANGE ARENA</Text><Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={s.label}>{arena.name}</Text></View>
                <LobbyGlyph name="chevron" color="#694638" size={15} />
              </View>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: !storageReady }} accessibilityLabel={"Battle against the computer in " + arena.name} disabled={!storageReady} onPress={() => router.navigate("/battle")} style={({ pressed }) => [s.battle, compact && s.battleCompact, pressed && s.pressed, !storageReady && s.disabled]}>
              {({pressed}) => <>
              <View pointerEvents="none" style={StyleSheet.absoluteFill}><LobbyBattleFace pressed={pressed} disabled={!storageReady} /></View>
              <View style={s.battleContent}><KitIcon source={mobileIcons.battle} size={27} /><Text style={s.battleText}>BATTLE</Text></View>
              </>}
            </Pressable>
          </View>
        </View>
        <SaveStatus />
      </View>
    </SafeAreaView>
  </View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0a1327" },
  background: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  backgroundImage: { width: "100%", height: "100%" },
  backgroundShade: { ...StyleSheet.absoluteFill, backgroundColor: "#17162a77" },
  safe: { flex: 1 },
  content: { flex: 1, gap: 8, paddingVertical: 9, width: "100%", maxWidth: 1360, alignSelf: "center" },
  top: { minHeight: 50, flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 6 },
  headerControls: { flexDirection: "row", alignItems: "center", gap: 6, marginLeft: "auto" },
  headerButton: { width: 48, height: 48, justifyContent: "center", paddingBottom: 2 },
  wallet: { flexDirection: "row", gap: 5 },
  counter: { justifyContent: "center", minWidth: 58, height: 40, paddingHorizontal: 11, paddingBottom: 2, maxWidth: 116 },
  counterContent: { flexDirection: "row", alignItems: "center", gap: 5, zIndex: 1 },
  counterText: { color: "#f2f6ff", fontSize: 14, fontWeight: "800", flexShrink: 1, fontVariant: ["tabular-nums"] },
  main: { flex: 1, minHeight: 0, flexDirection: "row", alignItems: "flex-end", gap: 14, paddingBottom: 3 },
  stacked: { flexDirection: "column", alignItems: "center", gap: 7 },
  rail: { alignSelf: "stretch", justifyContent: "space-between" },
  railStacked: { alignSelf: "center", gap: 6, maxWidth: 255 },
  giftSlot: { width: "100%", maxWidth: 220 },
  railActions: { flex: 1, alignItems: "flex-start", justifyContent: "center", gap: 8 },
  railActionsStacked: { flex: 0, flexDirection: "row" },
  railActionsShort: { flex: 1, alignItems: "center", justifyContent: "flex-start", gap: 6 },
  railButton: { width: 82, minHeight: 62, justifyContent: "center", paddingHorizontal: 6, paddingVertical: 6 },
  railButtonShort: { width: 68, minHeight: 54, paddingHorizontal: 4, paddingVertical: 4 },
  railContent: { alignItems: "center", zIndex: 1 },
  railLabel: { color: "#40273c", fontSize: 11, fontWeight: "900", lineHeight: 14 },
  copy: { flex: 1, minWidth: 0 },
  label: { color: "#40273c", fontSize: 15, fontWeight: "900" },
  stage: { flex: 1, minHeight: 0, minWidth: 0, alignSelf: "stretch", justifyContent: "flex-end", alignItems: "center", gap: 5 },
  stackedStage: { width: "100%" },
  figure: { width: "100%", alignItems: "center", justifyContent: "flex-end" },
  platform: { position: "absolute", bottom: 0, alignSelf: "center" },
  platformImage: { width: "100%", height: "100%" },
  fighterPicker: { width: "100%", maxWidth: 222, paddingHorizontal: 14, paddingVertical: 6, justifyContent: "center" },
  fighterName: { color: "#fff3dc", fontSize: 17, fontWeight: "900", textAlign: "center", zIndex: 1 },
  actions: { gap: 7 },
  arena: { justifyContent: "center", paddingHorizontal: 12, paddingVertical: 7 },
  arenaContent: { flexDirection: "row", alignItems: "center", gap: 6, zIndex: 1 },
  arenaCaption: { color: "#694638", fontSize: 9, fontWeight: "800", letterSpacing: .55 },
  battle: { minHeight: 62, paddingHorizontal: 8, paddingBottom: 4, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  battleCompact: { minHeight: 53 },
  battleContent: { flexDirection: "row", alignItems: "center", gap: 8, zIndex: 1 },
  battleText: { color: "#201603", fontSize: 24, fontWeight: "900", letterSpacing: 1.7 },
  pressed: { transform: [{ translateY: 2 }], opacity: .88 },
  disabled: { opacity: .44 },
});
