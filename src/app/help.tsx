import { router } from "expo-router";
import { View } from "react-native";
import { PodiumText as Text } from "@/components/game/podium-text";
import { Button, Icon, Panel, Screen } from "@/components/game/podium-ui";
import { useGameLayout } from "@/components/game/use-game-layout";
const steps = [["pull", "1. Pull back", "Touch the arena. Pull left and down. Pull farther for power."], ["aim", "2. Aim high", "Adjust your pull to guide the dotted arc over the ridge."], ["release", "3. Release", "Lift to throw your cup. The computer takes the next turn."]] as const;
export default function HelpScreen() {
  const { tight } = useGameLayout();
  return <Screen title="How to play" onBack={() => router.back()}>
    <View style={{ flex: 1, flexDirection: "row", gap: 12 }}>{steps.map(([icon, title, detail]) => <Panel key={title} style={{ flex: 1 }}><Icon name={icon} size={tight ? 40 : 48} /><Text style={{ fontSize: 18, color: "#493044", fontWeight: "900" }}>{title}</Text><Text style={{ color: "#795442", fontSize: tight ? 14 : 16, lineHeight: tight ? 20 : 24 }}>{detail}</Text></Panel>)}</View>
    <Text style={{ color: "#fff0d2", fontSize: 13 }}>Tap or pull forward to cancel. Angle, Power, and Throw are also available.</Text>
    <Button compact icon="home" onPress={() => router.back()}>Got it</Button>
  </Screen>;
}
