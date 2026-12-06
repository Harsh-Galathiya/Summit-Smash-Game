import Svg, { Path } from "react-native-svg";

const finishes = {
  coins: { rim: "#c38947", light: "#ffdc93", base: "#704137", fill: "#202941" },
  gems: { rim: "#a47979", light: "#dcc1b8", base: "#614459", fill: "#202b49" },
  help: { rim: "#d2a164", light: "#ffedb9", base: "#965938", fill: "#fff0ce" },
  settings: { rim: "#bd9064", light: "#ffe6b3", base: "#87513c", fill: "#fbe1b7" },
};

type LobbyButtonKind = keyof typeof finishes;

export function LobbyButtonFace({ kind, pressed = false }: { kind: LobbyButtonKind; pressed?: boolean }) {
  const { rim, light, base, fill } = finishes[kind];
  const width = kind === "coins" ? 104 : kind === "gems" ? 78 : 48;
  const r = width - 1;
  return <Svg aria-hidden={true} width="100%" height="100%" viewBox={`0 0 ${width} 48`} preserveAspectRatio="none">
    <Path d={`M9 1H${r - 8}L${r} 9v28l-9 10H9L1 38V9Z`} fill={base} stroke="#281a31" strokeWidth="2" />
    <Path d={`M9 3H${r - 8}L${r - 2} 10v24l-8 9H10l-7-8V10Z`} fill={rim} />
    <Path d={`M9 3H${r - 8}L${r - 2} 10H3Z`} fill={light} opacity={pressed ? .65 : 1} />
    <Path d={`M11 8H${r - 10}l5 5v19l-6 7H12l-6-7V13Z`} fill={fill} />
  </Svg>;
}
