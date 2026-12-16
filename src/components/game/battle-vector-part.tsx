import { memo } from "react";
import { SvgXml } from "react-native-svg";
import type { StyleProp, ViewStyle } from "react-native";
import vectors from "@/game/podium/fighter-vectors.json";
import { battleFighterPartLayout } from "@/game/podium/battle-art";
import type { ArticulatedHero } from "@/game/podium/fighter-rig";

type Part = keyof typeof vectors.chai.parts;
// Parse stable SVG strings once per mounted layer. Only their parent joint
// transforms animate; no SVG strings or path data are rebuilt during frames.
const markup = Object.fromEntries((['chai', 'rival'] as const).map(hero => [hero,
  Object.fromEntries((Object.keys(vectors[hero].parts) as Part[]).map(part => {
    const box = battleFighterPartLayout[hero].parts[part];
    const viewBox = [70 + box.left * 1050 / 260, -65 + box.top * 1500 / 370, box.width * 1050 / 260, box.height * 1500 / 370].join(' ');
    return [part, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" preserveAspectRatio="none"><defs>${vectors[hero].defs}</defs>${vectors[hero].parts[part]}</svg>`];
  })),
])) as Record<ArticulatedHero, Record<Part, string>>;

export const BattleVectorPart = memo(function BattleVectorPart({ hero, part, style, onLoad, onError }: {
  hero: ArticulatedHero;
  part: Part;
  style: StyleProp<ViewStyle>;
  onLoad: () => void;
  onError: (message: string) => void;
}) {
  const box = battleFighterPartLayout[hero].parts[part];
  return <SvgXml xml={markup[hero][part]} width={box.width} height={box.height} style={style} pointerEvents="none"
    onLayout={onLoad} onError={error => onError(String(error))} />;
});
