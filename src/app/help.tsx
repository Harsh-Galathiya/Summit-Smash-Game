import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { Image } from "@/components/game/game-image";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Button, Panel, Screen } from "@/components/game/podium-ui";
import { useGameLayout } from "@/components/game/use-game-layout";
import { mobileIcons } from "@/game/podium/mobile-art";

const steps = [
  ["pull", "1. Pull back", "Touch the arena. Pull left and down. Pull farther for power."],
  ["aim", "2. Aim high", "Adjust your pull to guide the dotted arc over the ridge."],
  ["release", "3. Release", "Lift to throw your cup. The computer takes the next turn."],
] as const;

export default function HelpScreen() {
  const { tight, height } = useGameLayout();
  const short = height < 400;
  const imgH = short ? 44 : tight ? 64 : 84;
  return (
    <Screen title="How to play" onBack={() => router.back()}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, flexDirection: "row", gap: short ? 8 : 12 }}>
        {steps.map(([icon, title, detail]) => (
          <Panel key={title} style={{ flex: 1 }} contentStyle={{ padding: short ? 12 : 16, gap: 8 }}>
            <View style={{ flexDirection: short ? "row" : "column", alignItems: short ? "center" : "flex-start", gap: 8 }}>
              <Image
                source={mobileIcons[icon]}
                loading="eager"
                accessible={false}
                resizeMode="contain"
                style={{ width: Math.round(imgH * 1.5), height: imgH }}
              />
              <Text style={{ flexShrink: 1, fontSize: short ? 16 : 18, color: "#493044", fontWeight: "900" }}>{title}</Text>
            </View>
            <Text style={{ color: "#795442", fontSize: short ? 13 : 16, lineHeight: short ? 18 : 24 }}>{detail}</Text>
          </Panel>
        ))}
      </ScrollView>
      <Text style={{ color: "#fff0d2", fontSize: 13 }}>Tap or pull forward to cancel. Angle, Power, and Throw are also available.</Text>
      <Button compact icon="home" onPress={() => router.back()}>Got it</Button>
    </Screen>
  );
}
