import { colors } from "@/game/podium/design-system";
import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { Image } from "@/components/game/game-image";
import { PopIn } from "@/components/game/pop-in";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Button, Panel, Screen } from "@/components/game/podium-ui";
import { SkinSurface } from "@/components/game/skin-surface";
import { SpecialIcon } from "@/components/game/special-picker";
import { useGameLayout } from "@/components/game/use-game-layout";
import { mobileIcons } from "@/game/podium/mobile-art";
import { powerArt } from "@/game/podium/power-art";
import { powerHits } from "@/game/podium/powers";
import { specials } from "@/game/podium/specials";

const steps = [
  ["pull", "Pull back", "Drag left and down. A longer pull means more power."],
  ["aim", "Aim high", "Guide the dotted arc over the hill. Pull forward to cancel."],
  ["release", "Let go!", "Heads hurt most. Hit again and again for a combo."],
] as const;

const tricks = [
  { id: "power" as const, name: "Weapon power", detail: `Every fighter has one. ${powerHits} hits fill it!` },
  ...specials.map(({ detail, ...special }) => ({ ...special, detail: detail.split(": ")[1].replace(/^./, (letter) => letter.toUpperCase()) })),
];

export default function HelpScreen() {
  const { tight, height } = useGameLayout();
  const short = height < 460;
  const tall = height >= 600;
  const imgH = tall ? Math.min(190, Math.round(height * 0.2)) : short ? Math.max(52, Math.min(96, height - 294)) : tight ? 84 : 110;
  return (
    <Screen title="How to play" onBack={() => router.back()}>
      <View style={{ flex: 1, justifyContent: "center", gap: short ? 8 : 12 }}>
      <ScrollView style={{ flex: 1, maxHeight: tall ? imgH + 230 : undefined }} contentContainerStyle={{ flexGrow: 1, flexDirection: "row", gap: short ? 8 : 12 }}>
        {steps.map(([icon, title, detail], order) => (
          <PopIn key={title} order={order} style={{ flex: 1 }}>
            <Panel style={{ flex: 1 }} contentStyle={{ flex: 1, alignItems: "center", justifyContent: "center", padding: short ? 10 : 16, gap: short ? 3 : 8 }}>
              <Image source={mobileIcons[icon]} loading="eager" accessible={false} resizeMode="contain" style={{ width: Math.round(imgH * 1.6), height: imgH }} />
              <Text style={{ fontSize: short ? 17 : 21, lineHeight: short ? 21 : 26, color: colors.ink, fontWeight: "900" }}>{title}</Text>
              <Text style={{ color: colors.muted, fontSize: short ? 12.5 : 16, lineHeight: short ? 16 : 22, fontWeight: "700", textAlign: "center" }}>{detail}</Text>
            </Panel>
          </PopIn>
        ))}
      </ScrollView>
      <View style={{ flexDirection: "row", gap: short ? 8 : 12 }}>
        {tricks.map(({ id, name, detail }, i) => (
          <PopIn key={id} order={steps.length + i} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: short ? 5 : 9, paddingHorizontal: short ? 8 : 12, paddingVertical: short ? 6 : 10 }}>
            <SkinSurface kind="panel-purple" />
            <View>{id === "power" ? <Image source={powerArt.santa} accessible={false} resizeMode="contain" style={{ width: short ? 28 : 36, height: short ? 28 : 36 }} /> : <SpecialIcon id={id} size={short ? 28 : 36} />}</View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.gold, fontSize: short ? 13 : 16, lineHeight: short ? 16 : 20, fontWeight: "900" }}>{name}</Text>
              <Text style={{ color: colors.cream, fontSize: short ? 11 : 14, lineHeight: short ? 13.5 : 18, fontWeight: "700" }}>{detail}</Text>
            </View>
          </PopIn>
        ))}
      </View>
      <Button compact icon="home" onPress={() => router.back()} style={{ alignSelf: "center", minWidth: 240 }}>Got it</Button>
      </View>
    </Screen>
  );
}
