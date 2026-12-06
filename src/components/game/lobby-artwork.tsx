import Svg, { Path } from "react-native-svg";

const glyphs = {
  check: "m5 12 4 4L19 6",
  chevron: "m9 5 7 7-7 7",
};

type LobbyIcon = keyof typeof glyphs;

export function LobbyBattleFace() {
  return <Svg aria-hidden={true} width="100%" height="100%" viewBox="0 0 240 64" preserveAspectRatio="none">
    <Path d="M12 1h216l11 11v40l-11 11H12L1 52V12Z" fill="#a9522c" stroke="#302039" strokeWidth="2" />
    <Path d="M14 3h212l11 10v32l-11 10H14L3 45V13Z" fill="#ffc66b" />
    <Path d="M14 3h212l11 10H3Z" fill="#ffdda0" />
    <Path d="M3 45h234l-11 10H14Z" fill="#f6a567" />
  </Svg>;
}

export function LobbyFighterFace() {
  return <Svg aria-hidden={true} width="100%" height="100%" viewBox="0 0 250 56" preserveAspectRatio="none">
    <Path d="M14 1h222l13 12v30l-13 12H14L1 43V13Z" fill="#663b37" stroke="#23182d" strokeWidth="2" />
    <Path d="M15 3h220l12 11v24l-12 11H15L3 38V14Z" fill="#bd8353" />
    <Path d="M15 3h220l12 11H3Z" fill="#f6cd8e" />
    <Path d="M16 8h218l8 8v19l-8 8H16l-8-8V16Z" fill="#202942" />
    <Path d="M15 43h220l-5 5H20Z" fill="#eeb270" />
  </Svg>;
}

export function LobbyShopIcon() {
  return <Svg aria-hidden={true} width={27} height={27} viewBox="0 0 28 28">
    <Path d="M4 12h20v13H4Z" fill="#ffd38a" stroke="#6e423a" strokeWidth="1.5" />
    <Path d="M10 17h8v8h-8Z" fill="#98513c" />
    <Path d="M2 12 5 5h18l3 7-3 3-4-2-5 2-5-2-4 2Z" fill="#f3a14d" stroke="#6e423a" strokeWidth="1.5" strokeLinejoin="round" />
    <Path d="M5 5h18l1 3H4Z" fill="#ffe3a8" />
    <Path d="m9 13 2-8m8 8-2-8" stroke="#ad5b3e" strokeWidth="1.5" />
  </Svg>;
}

export function LobbyGlyph({ name, size, color }: { name: LobbyIcon; size: number; color: string }) {
  return <Svg aria-hidden={true} width={size} height={size} viewBox="0 0 24 24">
    <Path d={glyphs[name]} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>;
}
