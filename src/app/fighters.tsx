import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Image } from "@/components/game/game-image";
import { Modal, Platform, StyleSheet, View, type ImageRequireSource } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import { GamePopup, PopupAction, PopupActionRow, PopupFeatureCard, PopupViewport, popupRowAction } from "@/components/game/game-popup";
import { LobbyHeroStage } from "@/components/game/lobby-hero-stage";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Badge, Button, Screen } from "@/components/game/podium-ui";
import { SaveStatus } from "@/components/game/save-status";
import { SkinSurface } from "@/components/game/skin-surface";
import { useGameLayout } from "@/components/game/use-game-layout";
import { battleAvatars, battleFootAnchors } from "@/game/podium/battle-art";
import { heroes, rahulLooks, signatureLooks, wearsOutfits } from "@/game/podium/catalog";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { lobbyFighterArt } from "@/game/podium/lobby-outfits";
import { useProfile } from "@/game/podium/profile";
import { lookOf, type Look } from "@/game/podium/profile-data";
import { outfits, type OutfitId } from "@/game/podium/progression";

type Hero = (typeof heroes)[number];
type UnlockPrompt = {
  title: string;
  detail: string;
  artwork: ImageRequireSource;
  cost: number;
  apply: () => void;
};

const shortOutfitNames: Record<OutfitId, string> = {
  classic: "Classic",
  royal: "Royal",
  jade: "Jade",
  midnight: "Midnight",
};

export default function FightersScreen() {
  const { collection } = useLocalSearchParams<{ collection?: string }>();
  const { profile, storageReady, chooseHero, equipOutfit, update } = useProfile();
  const { width, height } = useGameLayout();
  const sideBySide = width >= 620 || (width >= 460 && width > height);
  const compact = height < 440;
  const tiny = sideBySide && (height < 360 || width < 760);

  const [previewHeroId, setPreviewHeroId] = useState<Hero["id"]>(profile.hero);
  const [unlockPrompt, setUnlockPrompt] = useState<UnlockPrompt | null>(null);

  const previewHero = heroes.find((item) => item.id === previewHeroId) ?? heroes[0];
  const heroOwned = profile.ownedHeroes.includes(previewHero.id);
  const activeOutfit = lookOf(previewHero.id, profile);
  const equippedOutfitObj = outfits.find((item) => item.id === activeOutfit) ?? outfits[0];

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  function selectHero(item: Hero) {
    setPreviewHeroId(item.id);
    if (profile.ownedHeroes.includes(item.id) && storageReady) {
      chooseHero(item.id);
    }
  }

  function promptHeroUnlock(item: Hero) {
    setUnlockPrompt({
      title: `Unlock ${item.name}`,
      detail: "Unlock and select this fighter for your roster.",
      artwork: lobbyFighterArt(item.id, "classic"),
      cost: item.cost,
      apply: () => {
        chooseHero(item.id);
        setPreviewHeroId(item.id);
      },
    });
  }

  function handleOutfitPress(outfit: (typeof outfits)[number]) {
    if (!storageReady || !wearsOutfits(previewHero.id)) return;
    if (profile.ownedOutfits.includes(outfit.id)) {
      equipOutfit(outfit.id);
      return;
    }
    if (profile.coins < outfit.cost) return;
    setUnlockPrompt({
      title: `Unlock ${outfit.name}`,
      detail: "Unlock and equip this outfit for Chai fighters.",
      artwork: lobbyFighterArt(previewHero.id, outfit.id),
      cost: outfit.cost,
      apply: () => equipOutfit(outfit.id),
    });
  }

  return (
    <Screen title={collection ? "Fighter collection" : "Pick a fighter"} onBack={goBack} scrimColor="#1d132b8c">
      <View style={[s.layout, sideBySide && s.split, compact && s.compactGap]}>
        <View style={[sideBySide ? s.showcaseColumn : s.stackedShowcase]}>
          <FighterShowcase
            hero={previewHero}
            outfit={activeOutfit}
                        height={sideBySide ? undefined : Math.round(height * 0.34)}
          />
          <View style={s.recordPill}>
            <SkinSurface kind="panel-purple" corner={10} />
            <Text numberOfLines={1} style={s.record}>
              {heroOwned
                ? `${profile.wins} wins · ${profile.battles} duels · ${profile.streak} streak`
                : `Locked · Unlock for ${previewHero.cost.toLocaleString()} coins`}
            </Text>
          </View>
        </View>

        <View style={[s.console, sideBySide && !compact && s.wideConsole, compact && s.compactConsole, tiny && s.tinyConsole]}>
          <SkinSurface kind="panel-purple" corner={20} />

          <View style={s.headerRow}>
            <View style={s.details}>
              <Text accessibilityRole="header" accessibilityLiveRegion="polite" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78} style={[s.fighterName, compact && s.compactName]}>
                {previewHero.name}
              </Text>
              <Text numberOfLines={1} style={s.tag}>{previewHero.tag}</Text>
            </View>
            <View accessible accessibilityLabel={`${profile.coins.toLocaleString()} coins`} style={s.walletPill}>
              <SkinSurface kind="wallet" corner={12} />
              <Badge kind="coin" size={18} />
              <Text style={s.walletText}>{profile.coins.toLocaleString()}</Text>
            </View>
          </View>

          <SaveStatus />

          <View style={s.rosterSection}>
            <View style={s.sectionHead}>
              <Text style={s.sectionTitle}>Roster</Text>
              <Text style={s.sectionMeta}>{profile.ownedHeroes.length}/{heroes.length} unlocked</Text>
            </View>
            <View style={s.rosterRow}>
              {heroes.map((item) => {
                const owned = profile.ownedHeroes.includes(item.id);
                const selected = previewHero.id === item.id;
                return (
                  <FighterCard
                    key={item.id}
                    hero={item}
                    owned={owned}
                    selected={selected}
                    compact={compact}
                    tiny={tiny}
                    onPress={() => selectHero(item)}
                  />
                );
              })}
            </View>
          </View>

          <View style={s.outfitSection}>
            <View style={s.sectionHead}>
              <Text style={s.sectionTitle}>Outfit</Text>
              <Text style={s.sectionMeta}>
                {previewHero.id === "rahul" ? "Both free" : !wearsOutfits(previewHero.id) ? "Signature look" : equippedOutfitObj.name}
              </Text>
            </View>
            {previewHero.id === "rahul" ? (
              <View style={s.outfitRow}>
                {rahulLooks.map((look) => {
                  const worn = profile.rahulLook === look.id;
                  return (
                    <Pressable
                      key={look.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${look.name}${worn ? ", equipped" : ", owned"}`}
                      accessibilityState={{ selected: worn, disabled: !storageReady }}
                      disabled={!storageReady}
                      onPress={() => update({ rahulLook: look.id })}
                      style={({ pressed }) => [s.outfitChip, compact && s.outfitChipCompact, pressed && s.pressedCard]}
                    >
                      <SkinSurface kind={worn ? "button-gold" : "panel-cream"} corner={10} />
                      <View style={[s.swatch, { backgroundColor: look.color }]} />
                      <View style={s.outfitCopy}>
                        <Text numberOfLines={1} style={[s.outfitName, worn && s.outfitNameEquipped]}>{look.name}</Text>
                      </View>
                      {worn ? <Image source={cartoonArt["icon-check"]} accessible={false} resizeMode="contain" style={s.chipIcon} /> : null}
                    </Pressable>
                  );
                })}
              </View>
            ) : !wearsOutfits(previewHero.id) ? (
              <View style={s.scoutNote}>
                <SkinSurface kind="panel-cream" corner={10} />
                <Text style={s.scoutNoteText}>{signatureLooks[previewHero.id]}</Text>
              </View>
            ) : (
              <View style={s.outfitRow}>
                {outfits.map((outfit) => {
                  const owned = profile.ownedOutfits.includes(outfit.id);
                  const equipped = profile.outfit === outfit.id;
                  const affordable = owned || profile.coins >= outfit.cost;
                  return (
                    <Pressable
                      key={outfit.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${outfit.name}${equipped ? ", equipped" : owned ? ", owned" : `, ${outfit.cost} coins`}`}
                      accessibilityState={{ selected: equipped, disabled: !storageReady || (!owned && !affordable) }}
                      disabled={!storageReady || (!owned && !affordable)}
                      onPress={() => handleOutfitPress(outfit)}
                      style={({ pressed }) => [
                        s.outfitChip,
                        compact && s.outfitChipCompact,
                        !affordable && s.disabledChip,
                        pressed && s.pressedCard,
                      ]}
                    >
                      <SkinSurface kind={equipped ? "button-gold" : "panel-cream"} corner={10} />
                      <View style={[s.swatch, { backgroundColor: outfit.color }]} />
                      <View style={s.outfitCopy}>
                        <Text numberOfLines={1} style={[s.outfitName, equipped && s.outfitNameEquipped]}>
                          {shortOutfitNames[outfit.id]}
                        </Text>
                        {!owned ? (
                          <Text numberOfLines={1} style={s.outfitCost}>
                            {(outfit.cost / 1000).toFixed(0)}k
                          </Text>
                        ) : null}
                      </View>
                      {equipped ? (
                        <Image source={cartoonArt["icon-check"]} accessible={false} resizeMode="contain" style={s.chipIcon} />
                      ) : !owned ? (
                        <Image source={cartoonArt["icon-lock"]} accessible={false} resizeMode="contain" style={s.chipIcon} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          <View style={s.footer}>
            {!heroOwned ? (
              <Button
                compact={compact}
                disabled={!storageReady || profile.coins < previewHero.cost}
                onPress={() => promptHeroUnlock(previewHero)}
              >
                {profile.coins >= previewHero.cost
                  ? `Unlock · ${previewHero.cost.toLocaleString()} coins`
                  : `Need ${previewHero.cost.toLocaleString()} coins`}
              </Button>
            ) : (
              <Button
                compact={compact}
                icon={collection ? undefined : "arenas"}
                onPress={collection ? goBack : () => router.push("/arenas")}
              >
                {collection ? "Done" : "Choose arena"}
              </Button>
            )}
          </View>
        </View>
      </View>

      {unlockPrompt ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setUnlockPrompt(null)} supportedOrientations={["landscape-left", "landscape-right", "portrait"]}>
          <PopupViewport dimmed>
            <GamePopup
              title={unlockPrompt.title}
              onClose={() => setUnlockPrompt(null)}
              actions={
                <PopupActionRow>
                  <PopupAction tone="red" style={popupRowAction} onPress={() => setUnlockPrompt(null)}>Cancel</PopupAction>
                  <PopupAction
                    tone="green"
                    style={popupRowAction}
                    disabled={!storageReady || profile.coins < unlockPrompt.cost}
                    onPress={() => {
                      const run = unlockPrompt.apply;
                      setUnlockPrompt(null);
                      run();
                    }}
                  >
                    Unlock
                  </PopupAction>
                </PopupActionRow>
              }
            >
              <PopupFeatureCard style={s.unlockCard}>
                <View style={s.unlockThumb}>
                  <SkinSurface kind="panel-cream" corner={10} />
                  <Image source={unlockPrompt.artwork} accessible={false} resizeMode="contain" style={s.unlockArt} />
                </View>
                <View style={s.unlockCopy}>
                  <Text style={s.unlockDetail}>{unlockPrompt.detail}</Text>
                  <View style={s.unlockCost}>
                    <Badge kind="coin" size={18} />
                    <Text style={s.unlockCostText}>{unlockPrompt.cost.toLocaleString()} coins</Text>
                  </View>
                  <Text style={s.unlockAfter}>
                    Balance after: {(profile.coins - unlockPrompt.cost).toLocaleString()} coins
                  </Text>
                </View>
              </PopupFeatureCard>
            </GamePopup>
          </PopupViewport>
        </Modal>
      ) : null}
    </Screen>
  );
}

function FighterShowcase({ hero, outfit, height }: { hero: Hero; outfit: Look; height?: number }) {
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const classic = !wearsOutfits(hero.id) || outfit === "classic";
  const stageWidth = Math.max(80, bounds.width);
  const stageHeight = Math.max(80, bounds.height);

  // Align feet on the podium using the same proportional geometry as the Lobby stage.
  const figureHeight = Math.max(60, Math.min(340, stageHeight / 1.18, stageWidth / 0.78));
  const figureWidth = figureHeight * 0.72;
  const platformWidth = Math.min(stageWidth * 0.96, Math.max(110, figureWidth * 1.38));
  const platformHeight = platformWidth * 0.28;
  const footLift = platformHeight * 0.62;

  const spriteWidth = classic ? 260 : 112;
  const spriteHeight = classic ? 370 : 144;
  const spriteScale = Math.min(figureWidth / spriteWidth, figureHeight / spriteHeight);
  const spriteCenter = !wearsOutfits(hero.id) ? 130 : hero.id === "chai" ? (classic ? 113 : 49) : (classic ? 115 : 49.5);
  const spriteSole = classic ? battleFootAnchors[hero.id] : hero.id === "chai" ? 137 : 138;
  const spriteX = (spriteWidth / 2 - spriteCenter) * spriteScale;
  const spriteY = (figureHeight - spriteHeight * spriteScale) / 2 + (spriteHeight - spriteSole) * spriteScale;

  return (
    <View
      style={[s.showcase, height === undefined ? s.wideShowcase : { height, maxHeight: 320 }]}
      onLayout={({ nativeEvent: { layout } }) => setBounds({ width: layout.width, height: layout.height })}
    >
      {bounds.width > 0 ? <LobbyHeroStage hero={hero.id} outfit={outfit} name={hero.name} width={stageWidth} fighter={figureHeight}
        platformArt={cartoonArt.platform} platform={{ width: platformWidth, height: platformHeight, lift: footLift }}
        picture={{ width: figureWidth, height: figureHeight, transform: [{ translateX: spriteX }, { translateY: spriteY }] }} /> : null}
    </View>
  );
}

function FighterCard({ hero, owned, selected, compact, tiny, onPress }: {
  hero: Hero; owned: boolean; selected: boolean; compact: boolean; tiny: boolean; onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${hero.name}${owned ? (selected ? ", selected" : "") : `, locked, ${hero.cost} coins`}`}
      accessibilityState={{ selected }}
      {...(Platform.OS === "web" ? { "aria-pressed": selected } : {})}
      onPress={onPress}
      style={({ pressed }) => [s.card, compact && s.compactCard, tiny && s.tinyCard, pressed && s.pressedCard]}
    >
      <View pointerEvents="none" style={s.cardInner}>
        <View style={[s.cardStage, selected && s.cardStageSelected]} />
        <View style={[s.cardLabelBand, selected && s.cardLabelBandSelected]} />
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, !selected && s.inactiveFrame]}>
        <SkinSurface kind={selected ? "frame-selected" : "frame-card"} corner={14} />
      </View>
      <View style={s.cardBody}>
        <Image
          source={battleAvatars[hero.id]}
          accessible={false}
          resizeMode="contain"
          fadeDuration={0}
          style={[s.avatar, compact && s.compactAvatar, tiny && s.tinyAvatar, !owned && s.lockedAvatar]}
        />
      </View>
      <View style={[s.cardNameWrap, tiny && s.tinyNameWrap]}>
        <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.78} style={[s.cardName, tiny && s.tinyName, selected && s.selectedName]}>
          {hero.name}
        </Text>
      </View>
      {selected && owned ? (
        <View style={s.statusBadge}>
          <SkinSurface kind="utility" corner={8} />
          <Image source={cartoonArt["icon-check"]} accessible={false} resizeMode="contain" style={s.badgeIcon} />
        </View>
      ) : !owned ? (
        <View style={s.statusBadge}>
          <SkinSurface kind="utility" corner={8} />
          <Image source={cartoonArt["icon-lock"]} accessible={false} resizeMode="contain" style={s.badgeIcon} />
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  layout: { flex: 1, minHeight: 0, width: "100%", alignSelf: "center", maxWidth: 500, gap: 10 },
  split: { flexDirection: "row", alignItems: "stretch", maxWidth: 1000, maxHeight: 490, marginVertical: "auto", gap: 18 },
  compactGap: { gap: 10 },
  showcaseColumn: { flex: 0.9, minHeight: 0, minWidth: 0, alignItems: "center", justifyContent: "center", gap: 6 },
  stackedShowcase: { alignItems: "center", gap: 4 },
  showcase: { width: "100%", alignItems: "center", justifyContent: "flex-end", minWidth: 0 },
  wideShowcase: { flex: 1, minHeight: 0 },
  recordPill: { paddingHorizontal: 14, paddingVertical: 6 },
  record: { color: "#fff0d2", fontSize: 12, lineHeight: 15, fontWeight: "900", textAlign: "center" },
  console: { flex: 1.2, minWidth: 0, minHeight: 0, padding: 16, gap: 10 },
  wideConsole: { height: "100%", maxHeight: 410, alignSelf: "center" },
  compactConsole: { padding: 11, gap: 6 },
  tinyConsole: { padding: 9, gap: 4 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, borderBottomWidth: 1, borderBottomColor: "#9b6e785e", paddingBottom: 6 },
  details: { flex: 1, minWidth: 0 },
  fighterName: { color: "#fff0d2", fontSize: 28, lineHeight: 32, fontWeight: "900" },
  compactName: { fontSize: 22, lineHeight: 25 },
  tag: { color: "#dcc1bd", fontSize: 12, lineHeight: 15, fontWeight: "700" },
  walletPill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, paddingVertical: 6, minHeight: 34 },
  walletText: { color: "#ffdb87", fontSize: 13, fontWeight: "900", fontVariant: ["tabular-nums"] },
  rosterSection: { gap: 4 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  sectionTitle: { color: "#ffdda0", fontSize: 14, lineHeight: 17, fontWeight: "900", textTransform: "uppercase" },
  sectionMeta: { color: "#dac4d7", fontSize: 12, lineHeight: 15, fontWeight: "800" },
  rosterRow: { flexDirection: "row", gap: 8 },
  card: { flex: 1, minWidth: 0, minHeight: 108, paddingHorizontal: 8, paddingVertical: 8, alignItems: "center", justifyContent: "space-between", gap: 3 },
  compactCard: { minHeight: 84, paddingVertical: 6, paddingHorizontal: 6 },
  tinyCard: { minHeight: 68, paddingHorizontal: 4, gap: 0 },
  cardInner: { position: "absolute", top: 6, bottom: 6, left: 6, right: 6, borderRadius: 10, overflow: "hidden" },
  cardStage: { flex: 1, backgroundColor: "#361d4e" },
  cardStageSelected: { backgroundColor: "#4f2a70" },
  cardLabelBand: { height: 30, backgroundColor: "#fff0d2", borderTopWidth: 1, borderTopColor: "#d9b489" },
  cardLabelBandSelected: { backgroundColor: "#43245f", borderTopColor: "#ffbe3666" },
  cardBody: { flex: 1, alignItems: "center", justifyContent: "center" },
  cardNameWrap: { minHeight: 26, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
  tinyNameWrap: { paddingHorizontal: 0 },
  pressedCard: { transform: [{ scale: 0.97 }], opacity: 0.86 },
  inactiveFrame: { opacity: 0.86 },
  statusBadge: { position: "absolute", right: 7, top: 7, width: 22, height: 22, alignItems: "center", justifyContent: "center" },
  badgeIcon: { width: 14, height: 14 },
  avatar: { height: 50, width: 50 },
  compactAvatar: { height: 38, width: 38 },
  tinyAvatar: { height: 30, width: 30 },
  lockedAvatar: { opacity: 0.74 },
  cardName: { color: "#482b40", fontSize: 11, lineHeight: 13, fontWeight: "900", textAlign: "center" },
  tinyName: { fontSize: 8, lineHeight: 10 },
  selectedName: { color: "#fff0d2" },
  outfitSection: { gap: 4 },
  outfitRow: { flexDirection: "row", gap: 6 },
  outfitChip: { flex: 1, minWidth: 0, minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: 7, paddingVertical: 5 },
  outfitChipCompact: { minHeight: 36, paddingHorizontal: 5, gap: 4 },
  disabledChip: { opacity: 0.62 },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: "#482b40" },
  outfitCopy: { flexShrink: 1, minWidth: 0 },
  outfitName: { color: "#482b40", fontSize: 11, lineHeight: 13, fontWeight: "900" },
  outfitNameEquipped: { color: "#2b1606" },
  outfitCost: { color: "#795842", fontSize: 9, lineHeight: 11, fontWeight: "900" },
  chipIcon: { width: 13, height: 13 },
  scoutNote: { minHeight: 36, justifyContent: "center", paddingHorizontal: 12, paddingVertical: 6 },
  scoutNoteText: { color: "#694638", fontSize: 12, fontWeight: "800", textAlign: "center" },
  footer: { marginTop: "auto" },
  unlockCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  unlockThumb: { width: 68, height: 68, padding: 6, alignItems: "center", justifyContent: "center" },
  unlockArt: { width: "100%", height: "100%" },
  unlockCopy: { flex: 1, minWidth: 0, gap: 4 },
  unlockDetail: { color: "#fff0d2", fontSize: 13, lineHeight: 17, fontWeight: "700" },
  unlockCost: { flexDirection: "row", alignItems: "center", gap: 5 },
  unlockCostText: { color: "#ffdb87", fontSize: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },
  unlockAfter: { color: "#dfc8dc", fontSize: 11, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
