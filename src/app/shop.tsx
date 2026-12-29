import { colors } from "@/game/podium/design-system";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Modal, ScrollView, StyleSheet, View, type ImageRequireSource } from "react-native";
import { Pressable } from "@/components/game/tap-pressable";
import { Image } from "@/components/game/game-image";
import { GamePopup, PopupAction, PopupActionRow, PopupFeatureCard, PopupViewport, popupRowAction } from "@/components/game/game-popup";
import { PopIn } from "@/components/game/pop-in";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Badge, Button, Screen } from "@/components/game/podium-ui";
import type { ActionTone } from "@/components/game/kit-action-face";
import { SaveStatus } from "@/components/game/save-status";
import { SkinSurface } from "@/components/game/skin-surface";
import { useGameLayout } from "@/components/game/use-game-layout";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { useProfile } from "@/game/podium/profile";
import { coinPacks, diamondPacks } from "@/game/podium/profile-data";

const categories = ["Coins", "Diamonds"] as const;
type Category = (typeof categories)[number];
type Purchase = {
  title: string;
  detail: string;
  artwork: ImageRequireSource;
  costLabel: string;
  afterLabel: string;
  currency: "coin" | "gem";
  confirmLabel: string;
  apply: () => void;
};

const packTiers = ["Starter pouch", "Popular stash", "Best value vault"] as const;
const coinArt = cartoonArt["coin-stack"];
const diamondArt = cartoonArt["diamond-stack"];

export default function ShopScreen() {
  const { profile, storageReady, buyCoins, buyDiamonds } = useProfile();
  const { width, height } = useGameLayout();
  const [category, setCategory] = useState<Category>("Coins");
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const pending = useRef<Purchase | null>(null);
  const short = height < 420;
  // On a phone the whole card, with its button, fits without scrolling.
  const tall = height >= 600;
  const artHeight = short ? Math.max(64, Math.min(112, height - 285)) : tall ? Math.min(270, Math.round(height * 0.3)) : 178;
  const columns = width < 460 ? 2 : 3;
  const cardWidth = Math.max(90, Math.min(tall ? 330 : 254, Math.floor((Math.min(width, 1200) - 52 - (columns - 1) * 10) / columns)));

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
    <Screen title="Shop" onBack={() => router.canGoBack() ? router.back() : router.replace("/")} scrimColor="#24162b99">
      <View style={s.toolbar}>
        <View accessibilityRole="tablist" style={s.categories}>
          {categories.map(tab => {
            const active = tab === category;
            return (
              <Pressable
                key={tab}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                aria-selected={active}
                onPress={() => setCategory(tab)}
                style={({ pressed }) => [s.category, pressed && s.pressed]}
              >
                <SkinSurface kind={active ? "button-gold" : "panel-cream"} />
                <Badge kind={tab === "Coins" ? "coin" : "gem"} size={18} />
                <Text style={[s.tabText, active && s.activeTabText]}>{tab}</Text>
              </Pressable>
            );
          })}
        </View>
        {short ? <Button compact secondary icon="gift" onPress={() => router.push("/rewards")}>Daily gift</Button> : null}
        <View style={s.wallet}>
          <WalletBalance kind="coin" value={profile.coins} />
          <WalletBalance kind="gem" value={profile.gems} />
        </View>
      </View>

      <SaveStatus />

      <ScrollView key={category} contentContainerStyle={[s.scroll, tall && s.centered]} showsVerticalScrollIndicator={false}>
        {short ? null : <Text style={s.note}>
          {category === "Coins" ? "Exchange diamonds for coins." : "Exchange coins for diamonds."}
        </Text>}
        <View style={s.catalog}>
          {category === "Coins" ? coinPacks.map((pack, index) => (
            <ShopCard
              key={pack.id}
              order={index}
              name={`${pack.amount.toLocaleString()} coins`}
              caption={packTiers[index]}
              artwork={coinArt}
              artHeight={artHeight}
              width={cardWidth}
              artScale={0.77 + index * 0.105}
              action={`${pack.price} diamonds`}
              affordable={profile.gems >= pack.price}
              disabled={!storageReady}
              onPress={() => showPurchase({
                title: `Get ${pack.amount.toLocaleString()} coins`,
                detail: `Exchange ${pack.price} diamonds for ${pack.amount.toLocaleString()} coins.`,
                artwork: coinArt,
                costLabel: `${pack.price} diamonds`,
                afterLabel: `${(profile.gems - pack.price).toLocaleString()} diamonds`,
                currency: "gem",
                confirmLabel: "Exchange",
                apply: () => buyCoins(pack.id),
              })}
            />
          )) : null}

          {category === "Diamonds" ? diamondPacks.map((pack, index) => (
            <ShopCard
              key={pack.id}
              order={index}
              name={`${pack.amount.toLocaleString()} diamonds`}
              caption={packTiers[index]}
              artwork={diamondArt}
              artHeight={artHeight}
              width={cardWidth}
              artScale={0.77 + index * 0.105}
              action={`${pack.price.toLocaleString()} coins`}
              affordable={profile.coins >= pack.price}
              disabled={!storageReady}
              onPress={() => showPurchase({
                title: `Get ${pack.amount.toLocaleString()} diamonds`,
                detail: `Exchange ${pack.price.toLocaleString()} coins for ${pack.amount.toLocaleString()} diamonds.`,
                artwork: diamondArt,
                costLabel: `${pack.price.toLocaleString()} coins`,
                afterLabel: `${(profile.coins - pack.price).toLocaleString()} coins`,
                currency: "coin",
                confirmLabel: "Exchange",
                apply: () => buyDiamonds(pack.id),
              })}
            />
          )) : null}
        </View>
        {short ? null : <Button compact secondary icon="gift" onPress={() => router.push("/rewards")} style={s.bonus}>Daily gift</Button>}
      </ScrollView>

      {purchase ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => showPurchase(null)} supportedOrientations={["landscape-left", "landscape-right", "portrait"]}>
          <PopupViewport dimmed>
            <GamePopup
              title={purchase.title}
              onClose={() => showPurchase(null)}
              actions={
                <PopupActionRow>
                  <PopupAction tone="red" style={popupRowAction} onPress={() => showPurchase(null)}>Cancel</PopupAction>
                  <PopupAction tone="green" style={popupRowAction} disabled={!storageReady} onPress={confirm}>{purchase.confirmLabel}</PopupAction>
                </PopupActionRow>
              }
            >
              <PopupFeatureCard style={s.purchasePreview}>
                <View style={s.purchaseThumb}>
                  <SkinSurface kind="panel-cream" />
                  <Image source={purchase.artwork} accessible={false} resizeMode="contain" style={s.purchaseArt} />
                </View>
                <View style={s.purchaseCopy}>
                  <Text style={s.purchaseDetail}>{purchase.detail}</Text>
                  <View style={s.purchaseCost}>
                    <Badge kind={purchase.currency} size={18} />
                    <Text style={s.purchaseCostText}>{purchase.costLabel}</Text>
                  </View>
                  <Text style={s.purchaseAfter}>Balance after: {purchase.afterLabel}</Text>
                </View>
              </PopupFeatureCard>
            </GamePopup>
          </PopupViewport>
        </Modal>
      ) : null}
    </Screen>
  );
}

function WalletBalance({ kind, value }: { kind: "coin" | "gem"; value: number }) {
  const amount = value.toLocaleString();
  return (
    <View accessible accessibilityLabel={amount + (kind === "coin" ? " coins" : " diamonds")} style={s.balance}>
      <SkinSurface kind="wallet" />
      <Badge kind={kind} size={21} />
      <Text adjustsFontSizeToFit minimumFontScale={0.65} numberOfLines={1} style={s.balanceValue}>{amount}</Text>
    </View>
  );
}

function ShopCard({ order, name, caption, artwork, action, affordable = true, disabled, onPress, width, artHeight, artScale = 1, actionTone = "gold" }: {
  order: number; name: string; caption?: string; artwork: ImageRequireSource; action: string; affordable?: boolean;
  disabled?: boolean; onPress?: () => void; width: number; artHeight: number;
  artScale?: number; actionTone?: ActionTone;
}) {
  return (
    <PopIn order={order} style={[s.card, { width }]}>
      <SkinSurface kind="panel-cream" />
      <View style={[s.display, { height: artHeight }]}>
        <SkinSurface kind="panel-purple" />
        <Image source={artwork} resizeMode="contain" accessible={false} fadeDuration={0} style={[s.art, { transform: [{ scale: artScale }] }]} />
      </View>
      <View style={s.product}>
        <Text numberOfLines={2} style={s.name}>{name}</Text>
        <Text numberOfLines={1} style={s.caption}>{affordable ? caption : `Not enough ${action.split(" ")[1]} yet`}</Text>
        <Button
          compact
          tone={affordable && !disabled ? actionTone : "gray"}
          disabled={disabled || !affordable}
          label={action + ": " + name + (affordable ? "" : `, not enough ${action.split(" ")[1]} yet`)}
          onPress={onPress}
          style={s.buy}
        >
          {action}
        </Button>
      </View>
    </PopIn>
  );
}

const s = StyleSheet.create({
  toolbar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  categories: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  category: { minHeight: 48, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 6 },
  pressed: { opacity: 0.7 },
  tabText: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  activeTabText: { color: "#2b1606" },
  wallet: { flexDirection: "row", gap: 6 },
  balance: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, minHeight: 40, paddingHorizontal: 12 },
  balanceValue: { color: colors.cream, fontSize: 14, fontWeight: "900", maxWidth: 112, fontVariant: ["tabular-nums"] },
  scroll: { paddingBottom: 12, gap: 8 },
  centered: { flexGrow: 1, justifyContent: "center", gap: 14 },
  note: { color: colors.cream, textAlign: "center", fontSize: 13, fontWeight: "700" },
  catalog: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 10 },
  card: { padding: 12, gap: 4 },
  display: { alignItems: "center", justifyContent: "center" },
  art: { width: "82%", height: "89%", maxWidth: 230 },
  product: { gap: 3, padding: 5 },
  name: { color: colors.ink, textAlign: "center", fontSize: 16, fontWeight: "900", lineHeight: 19 },
  caption: { color: colors.muted, textAlign: "center", fontSize: 12, fontWeight: "700" },
  buy: { width: "100%" },
  bonus: { alignSelf: "center", minWidth: 155, marginTop: 2 },
  purchasePreview: { flexDirection: "row", alignItems: "center", gap: 12 },
  purchaseThumb: { width: 68, height: 68, padding: 6, alignItems: "center", justifyContent: "center" },
  purchaseArt: { width: "100%", height: "100%" },
  purchaseCopy: { flex: 1, minWidth: 0, gap: 4 },
  purchaseDetail: { color: colors.cream, fontSize: 13, lineHeight: 17, fontWeight: "700" },
  purchaseCost: { flexDirection: "row", alignItems: "center", gap: 5 },
  purchaseCostText: { color: colors.gold, fontSize: 15, fontWeight: "900", fontVariant: ["tabular-nums"] },
  purchaseAfter: { color: colors.lilac, fontSize: 12, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
