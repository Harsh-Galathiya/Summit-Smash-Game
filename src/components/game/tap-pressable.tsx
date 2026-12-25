import { Pressable as NativePressable, type PressableProps } from "react-native";
import { playSound } from "@/game/podium/sound";
import type { SoundName } from "@/game/podium/sound-names";

/** A Pressable that pops when used. Pass `sound={null}` when the action makes its own sound. */
export function Pressable({ sound = "tap", onPress, ...props }: PressableProps & { sound?: SoundName | null }) {
  return <NativePressable {...props} onPress={onPress ? (event) => {
    if (sound) playSound(sound);
    onPress(event);
  } : onPress} />;
}
