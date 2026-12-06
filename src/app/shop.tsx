import { router } from "expo-router";
import { useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View, type ImageRequireSource } from "react-native";
import { Image } from "@/components/game/game-image";
import { GamePopup, PopupAction, PopupActionRow, PopupViewport, popupRowAction } from "@/components/game/game-popup";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Badge, Button, Screen } from "@/components/game/podium-ui";
import type { ActionTone } from "@/components/game/kit-action-face";
import { SaveStatus } from "@/components/game/save-status";
import { useGameLayout } from "@/components/game/use-game-layout";
import { battleFighters } from "@/game/podium/battle-art";
import { heroes } from "@/game/podium/catalog";
import { lobbyFighterArt } from "@/game/podium/lobby-outfits";
import { useProfile } from "@/game/podium/profile";
import { coinPacks } from "@/game/podium/profile-data";
import { outfits } from "@/game/podium/progression";

const categories = ["Characters", "Coins", "Diamonds", "Outfits"] as const;
type Category = (typeof categories)[number];
type Purchase = { title: string; detail: string; apply: () => void };
const diamondPacks = [40, 120, 360];
const coinArt = require("../../assets/podium/shop/coin-pack.webp");
const diamondArt = require("../../assets/podium/shop/diamond-pack.webp");

export default function ShopScreen() {
  const { profile, storageReady, chooseHero, buyCoins, equipOutfit } = useProfile();
  const { width, height } = useGameLayout();
  const [category, setCategory] = useState<Category>("Characters");
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const pending = useRef<Purchase | null>(null);
  const outfitHero = profile.hero === "scout" ? "chai" : profile.hero;
  const artHeight = height < 420 ? Math.max(82, Math.min(112, height - 260)) : 178;
  const columns = width < 460 ? 2 : category === "Outfits" && width >= 735 ? 4 : 3;
  // Include the screen padding and the vertical scrollbar in the row budget.
  const cardWidth = Math.max(90, Math.min(254, Math.floor((Math.min(width, 1200) - 52 - (columns - 1) * 10) / columns)));

  function showPurchase(next: Purchase | null) {
    pending.current = next;
    setPurchase(next);
  }

  function confirm() {
    const next = pending.current;
    showPurchase(null);
    next?.apply();
  }

  return (
    <Screen title="Shop" onBack={() => router.canGoBack() ? router.back() : router.replace("/")} scrimColor="#24162bcc">
      <View style={s.toolbar}>
        <View accessibilityRole="tablist" style={s.categories}>
          {categories.map(tab => (
            <Pressable key={tab} accessibilityRole="tab" accessibilityState={{ selected: tab === category }} aria-selected={tab === category}
              onPress={() => setCategory(tab)} style={({ pressed }) => [s.category, category === tab && s.activeCategory, pressed && s.pressed]}>
              <Text style={[s.tabText, category === tab && s.activeTabText]}>{tab}</Text>
            </Pressable>
          ))}
        </View>
        <View style={s.wallet}>
          <WalletBalance kind="coin" value={profile.coins} />
          <WalletBalance kind="gem" value={profile.gems} />
        </View>
      </View>
      <SaveStatus />
      <ScrollView key={category} contentContainerStyle={s.scroll} showsVerticalScrollIndicator>
        {category === "Coins" ? <Text style={s.note}>Exchange diamonds for coins.</Text> : null}
        {category === "Diamonds" ? <Text style={s.note}>Store purchases are unavailable. Earn diamonds from Daily Bonus and win streaks.</Text> : null}
        {category === "Outfits" && profile.hero === "scout" ? <Text style={s.note}>Outfits apply to Chai Commander and Chai Rival.</Text> : null}
        <View style={s.catalog}>
          {category === "Characters" ? heroes.map(hero => {
            const owned = profile.ownedHeroes.includes(hero.id);
            const active = profile.hero === hero.id;
            return <ShopCard key={hero.id} name={hero.name} artwork={battleFighters[hero.id]} artHeight={artHeight}
              width={cardWidth} tone={owned ? "fighter" : "featured"}
              caption={hero.cost === 0 ? "Starter fighter" : "Unlockable fighter"}
              actionTone={active ? "plum" : owned ? "blue" : "gold"}
              action={active ? "Selected" : owned ? "Select" : hero.cost.toLocaleString() + " coins"}
              affordable={owned || profile.coins >= hero.cost} disabled={!storageReady || active}
              onPress={() => owned ? chooseHero(hero.id) : showPurchase({
                title: "Unlock " + hero.name,
                detail: "Spend " + hero.cost.toLocaleString() + " coins to unlock and select this fighter.",
                apply: () => chooseHero(hero.id),
              })} />;
          }) : null}
          {category === "Coins" ? coinPacks.map((pack, index) => (
            <ShopCard key={pack.id} name={pack.amount.toLocaleString() + " coins"} artwork={coinArt} artHeight={artHeight}
              width={cardWidth} tone="coins" artScale={0.77 + index * 0.105} action={pack.price + " diamonds"}
              affordable={profile.gems >= pack.price} disabled={!storageReady}
              onPress={() => showPurchase({
                title: "Exchange diamonds",
                detail: "Spend " + pack.price + " diamonds for " + pack.amount.toLocaleString() + " coins.",
                apply: () => buyCoins(pack.id),
              })} />
          )) : null}
          {category === "Diamonds" ? diamondPacks.map((amount, index) => (
            <ShopCard key={amount} name={amount.toLocaleString() + " diamonds"} artwork={diamondArt}
              artHeight={artHeight} width={cardWidth} tone="diamonds" artScale={0.77 + index * 0.105}
              action="Unavailable" actionTone="gray" disabled />
          )) : null}
          {category === "Outfits" ? outfits.map(outfit => {
            const equipped = profile.outfit === outfit.id;
            const owned = profile.ownedOutfits.includes(outfit.id);
            return <ShopCard key={outfit.id} name={outfit.name} artwork={lobbyFighterArt(outfitHero, outfit.id)}
              artHeight={artHeight} width={cardWidth} tone="fighter" affordable={owned || profile.coins >= outfit.cost}
              action={equipped ? "Equipped" : owned ? "Equip" : outfit.cost.toLocaleString() + " coins"}
              actionTone={equipped ? "plum" : owned ? "blue" : "gold"}
              disabled={!storageReady || equipped}
              onPress={() => owned ? equipOutfit(outfit.id) : showPurchase({
                title: "Unlock " + outfit.name,
                detail: "Spend " + outfit.cost.toLocaleString() + " coins to unlock this outfit.",
                apply: () => equipOutfit(outfit.id),
              })} />;
          }) : null}
        </View>
        {category === "Diamonds" ? <Button compact secondary onPress={() => router.push("/rewards")} style={s.bonus}>Daily Bonus</Button> : null}
      </ScrollView>
      {purchase ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => showPurchase(null)} supportedOrientations={["landscape-left", "landscape-right", "portrait"]}>
          <PopupViewport dimmed>
            <GamePopup title={purchase.title} onClose={() => showPurchase(null)} actions={
              <PopupActionRow>
                <PopupAction secondary style={popupRowAction} onPress={() => showPurchase(null)}>Cancel</PopupAction>
                <PopupAction style={popupRowAction} disabled={!storageReady} onPress={confirm}>Confirm</PopupAction>
              </PopupActionRow>
            }>
              <Text style={s.note}>{purchase.detail}</Text>
            </GamePopup>
          </PopupViewport>
        </Modal>
      ) : null}
    </Screen>
  );
}

function WalletBalance({ kind, value }: { kind: "coin" | "gem"; value: number }) {
  const amount = value.toLocaleString();
  return <View accessible accessibilityLabel={amount + (kind === "coin" ? " coins" : " diamonds")} style={s.balance}>
    <Badge kind={kind} size={21} />
    <Text adjustsFontSizeToFit minimumFontScale={0.65} numberOfLines={1} style={s.balanceValue}>{amount}</Text>
  </View>;
}

function ShopCard({ name, caption, artwork, action, affordable = true, disabled, onPress, width, artHeight, tone, artScale = 1, actionTone = "gold" }: {
  name: string; caption?: string; artwork: ImageRequireSource; action: string; affordable?: boolean;
  disabled?: boolean; onPress?: () => void; width: number; artHeight: number;
  tone: "fighter" | "featured" | "coins" | "diamonds"; artScale?: number; actionTone?: ActionTone;
}) {
  return (
    <View style={[s.card, { width }]}>
      <View pointerEvents="none" style={s.inlay} />
      <View style={[s.display, s[tone], { height: artHeight }]}>
        <View style={s.platform} />
        <Image source={artwork} resizeMode="contain" accessible={false} fadeDuration={0}
          style={[s.art, { transform: [{ scale: artScale }] }]} />
      </View>
      <View style={s.product}>
        <Text numberOfLines={2} style={s.name}>{name}</Text>
        {caption || !affordable ? <Text numberOfLines={1} style={s.caption}>{affordable ? caption : "Insufficient balance"}</Text> : null}
        <Button compact tone={affordable && (!disabled || actionTone === "plum") ? actionTone : "gray"}
          disabled={disabled || !affordable} label={action + ": " + name + (affordable ? "" : ", insufficient balance")}
          onPress={onPress} style={s.buy}>{action}</Button>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  toolbar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  categories: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 3, borderWidth: 1, borderColor: "#ae7851", borderRadius: 13, backgroundColor: "#33213d", padding: 3 },
  category: { minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderRadius: 9, borderWidth: 1, borderColor: "transparent" },
  activeCategory: { backgroundColor: "#f9cc70", borderColor: "#ffe6af" },
  pressed: { opacity: 0.7 },
  tabText: { color: "#fff0d2", fontSize: 14, fontWeight: "800" },
  activeTabText: { color: "#40273c" },
  wallet: { flexDirection: "row", gap: 6 },
  balance: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, minHeight: 34, borderRadius: 10, paddingHorizontal: 8, borderWidth: 1, borderColor: "#c09258", backgroundColor: "#3a243f" },
  balanceValue: { color: "#fff0d2", fontSize: 14, fontWeight: "900", maxWidth: 112, fontVariant: ["tabular-nums"] },
  scroll: { paddingBottom: 12, gap: 8 },
  note: { color: "#fff0d2", textAlign: "center", fontSize: 13, fontWeight: "700" },
  catalog: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 },
  card: { padding: 4, borderRadius: 13, borderWidth: 2, borderBottomWidth: 4, borderColor: "#d89a48", borderTopColor: "#f8d68e", borderBottomColor: "#9b572f", backgroundColor: "#371c37" },
  display: { borderRadius: 9, borderWidth: 1, borderColor: "#b77a53", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  inlay: { position: "absolute", top: -5, alignSelf: "center", zIndex: 1, width: 8, height: 8, borderWidth: 1, borderColor: "#f9ce82", backgroundColor: "#a760ad", transform: [{ rotate: "45deg" }] },
  fighter: { backgroundColor: "#543a60" },
  featured: { backgroundColor: "#754738", borderColor: "#dca95d" },
  coins: { backgroundColor: "#654031", borderColor: "#d6a056" },
  diamonds: { backgroundColor: "#353d66", borderColor: "#8e91bd" },
  platform: { position: "absolute", bottom: 8, width: "70%", height: 15, borderRadius: 20, backgroundColor: "#28183066" },
  art: { width: "82%", height: "89%", maxWidth: 165 },
  product: { gap: 3, padding: 5 },
  name: { color: "#fff0d2", textAlign: "center", fontSize: 16, fontWeight: "900", lineHeight: 19 },
  caption: { color: "#edcbb4", textAlign: "center", fontSize: 11, fontWeight: "700" },
  buy: { width: "100%" },
  bonus: { alignSelf: "center", minWidth: 145 },
});

