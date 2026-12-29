import { colors } from "@/game/podium/design-system";
import { cartoonArt } from "@/game/podium/cartoon-art";
import { useIsFocused } from "expo-router";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Image as NativeImage, StyleSheet, View, type GestureResponderEvent, type ImageRequireSource, type ImageStyle } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";
import { banter } from "@/game/podium/banter";
import type { HeroId } from "@/game/podium/catalog";
import { lobbyFighterArt } from "@/game/podium/lobby-outfits";
import type { Look } from "@/game/podium/profile-data";
import { speak } from "@/game/podium/sound";
import type { VoiceName } from "@/game/podium/voice-files";
import { Image } from "./game-image";
import { Launched } from "./launched";
import { LobbyFighter3D, type LobbyFighterControl } from "./lobby-fighter-3d";
import { PodiumText as Text } from "./podium-text";
import { SunRays } from "./sun-rays";

/**
 * The fighter on the podium. Tap for a dance and a line, swipe to turn.
 * The picture shows first, and stays if 3D is not available.
 */
export function LobbyHeroStage({ hero, outfit, name, width, fighter, platform, picture, platformArt = cartoonArt.platform }: {
  hero: HeroId; outfit: Look; name: string; width: number; fighter: number;
  platform: { width: number; height: number; lift: number }; picture: ImageStyle; platformArt?: ImageRequireSource;
}) {
  // The match has its own 3D view, so this one is taken down whenever the home screen is covered.
  const focused = useIsFocused();
  const launched = useContext(Launched);
  const [ready, setReady] = useState<readonly HeroId[]>([]);
  const onReady = useCallback((id: HeroId) => setReady((now) => (now.includes(id) ? now : [...now, id])), []);
  const [failed, setFailed] = useState(false);
  const onFail = useCallback(() => setFailed(true), []);
  const [line, setLine] = useState<{ text: string; count: number } | null>(null);
  const control = useRef<LobbyFighterControl>({ danceAge: 99, turn: 0, speed: 0, held: false, voice: null, voiceAge: 0 });
  const say = (voice: VoiceName) => { speak(voice); control.current.voice = voice; control.current.voiceAge = 0; };
  const drag = useRef({ x: 0, time: 0, moved: 0, turn: 0 });
  const taps = useRef(0);
  const live = focused && ready.includes(hero) && !failed;

  useEffect(() => (focused ? () => setReady([]) : undefined), [focused]);
  useEffect(() => {
    if (!line) return;
    const timer = setTimeout(() => setLine(null), 2300);
    return () => clearTimeout(timer);
  }, [line]);
  // A new fighter introduces themselves.
  const previous = useRef(hero);
  useEffect(() => {
    if (previous.current === hero) return;
    previous.current = hero;
    const { text, voice } = banter(hero, "hello", 0);
    setLine({ text, count: ++taps.current });
    say(voice);
  }, [hero]);

  const cheer = () => {
    const count = ++taps.current;
    control.current.danceAge = 0;
    const { text, voice } = banter(hero, count % 3 === 0 ? "win" : count % 3 === 1 ? "hello" : "phew", count);
    setLine({ text, count });
    say(voice);
  };
  const start = ({ nativeEvent: { pageX } }: GestureResponderEvent) => {
    drag.current = { x: pageX, time: Date.now(), moved: 0, turn: control.current.turn };
    control.current.held = true;
    control.current.speed = 0;
  };
  const move = ({ nativeEvent: { pageX } }: GestureResponderEvent) => {
    const d = drag.current, moved = pageX - d.x;
    if (Math.abs(moved) > 8 || Math.abs(d.moved) > 8) control.current.turn = d.turn + moved * 0.014;
    if (Math.abs(moved) > Math.abs(d.moved)) d.moved = moved;
  };
  const end = ({ nativeEvent: { pageX } }: GestureResponderEvent) => {
    const d = drag.current;
    control.current.held = false;
    if (Math.abs(d.moved) <= 8) cheer();
    else control.current.speed = Math.max(-14, Math.min(14, ((pageX - d.x) * 14) / Math.max(60, Date.now() - d.time)));
  };

  const room = fighter * 0.3, canvasHeight = fighter + platform.lift + room;
  return <View
    accessible accessibilityRole="button" accessibilityLabel={`${name}. Tap to make them dance.`} onAccessibilityTap={cheer}
    onStartShouldSetResponder={() => true} onResponderGrant={start} onResponderMove={move} onResponderRelease={end}
    onResponderTerminate={() => { control.current.held = false; }}
    style={[s.stage, { height: fighter + platform.lift, paddingBottom: platform.lift }]}
  >
    <View pointerEvents="none" style={[s.center, { bottom: platform.lift + fighter * 0.5 }]}><SunRays size={fighter * 1.9} /></View>
    <View pointerEvents="none" style={[s.platform, { width: platform.width, height: platform.height }]}>
      <Image source={platformArt} accessible={false} resizeMode="contain" fadeDuration={0} style={s.fill} />
    </View>
    {live ? null : <NativeImage source={lobbyFighterArt(hero, outfit)} accessible={false} resizeMode="contain" fadeDuration={0} style={picture} />}
    {focused && !failed ? <View pointerEvents="none" style={[s.canvas, { height: canvasHeight }]}>
      <LobbyFighter3D hero={hero} outfit={outfit} width={width} height={canvasHeight} fighter={fighter * 0.96} floor={platform.lift} launched={launched} controlRef={control} onReady={onReady} onFail={onFail} />
    </View> : null}
    {line ? <Animated.View key={line.count} entering={ZoomIn.springify().damping(12)} pointerEvents="none" style={[s.bubble, { bottom: platform.lift + fighter * 0.74, left: Math.min(width / 2 + fighter * 0.24, Math.max(width / 2, width - 130)) }]}>
      <Text style={s.line}>{line.text}</Text>
      <View style={s.tail} />
    </Animated.View> : null}
  </View>;
}

const s = StyleSheet.create({
  stage: { width: "100%", alignItems: "center", justifyContent: "flex-end" },
  center: { position: "absolute", width: 0, height: 0, alignItems: "center", justifyContent: "center" },
  platform: { position: "absolute", bottom: 0, alignSelf: "center" },
  fill: { width: "100%", height: "100%" },
  canvas: { position: "absolute", bottom: 0, left: 0, right: 0, alignItems: "center" },
  bubble: { position: "absolute", maxWidth: 160, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 2.5, borderColor: colors.night, backgroundColor: "#fffaf0" },
  line: { color: colors.night, fontSize: 14, lineHeight: 18, fontWeight: "900", textAlign: "center" },
  tail: { position: "absolute", left: -7, top: "50%", marginTop: -6, width: 12, height: 12, backgroundColor: "#fffaf0", borderLeftWidth: 2.5, borderBottomWidth: 2.5, borderColor: colors.night, transform: [{ rotate: "45deg" }] },
});
