import { useEffect, useState, type MutableRefObject } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { Image } from "@/components/game/game-image";
import { battleFighters } from "@/game/podium/battle-art";
import type { HeroId } from "@/game/podium/catalog";
import { giantScale } from "@/game/podium/specials";
import type { BattleScene3DState } from "./battle-scene-3d";

type Frame = Pick<BattleScene3DState, "camera" | "shot" | "guide" | "turn" | "special" | "winner" | "lastHitSide" | "lastHitAge"> & {
  bodies: { x: number; y: number; angle: number }[];
  ground: number[];
};

const read = (s: BattleScene3DState): Frame => ({
  camera: s.camera, shot: s.shot, guide: s.guide, turn: s.turn, special: s.special, winner: s.winner, lastHitSide: s.lastHitSide, lastHitAge: s.lastHitAge,
  bodies: s.bodies.map(({ x, y, angle }) => ({ x, y, angle })),
  ground: Array.from({ length: 73 }, (_, i) => s.groundHeight(i * 50)),
});

/** The same objects as in 3D, drawn flat. */
function Thrown({ hero, shot, x, y, k }: { hero: HeroId; shot: Frame["shot"]; x: number; y: number; k: number }) {
  const turn = Math.sign(shot.vx) * shot.age * 460;
  return <G transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)}) scale(${k.toFixed(3)})`}>
    {hero === "chai" ? <>
      <Circle cx={24} cy={-4} r={11} fill="none" stroke="#e9ab2f" strokeWidth={6} /><Path d="M-24-22H24C24 8 14 18 0 18S-24 8-24-22Z" fill="#5b2a8c" /><Rect x={-25} y={-24} width={50} height={8} rx={3} fill="#e9ab2f" />
      <Rect x={-36} y={17} width={72} height={6} rx={3} fill="#fff6e2" />
    </> : hero === "rival" ? <>
      <Path d="M-13-22V-34H13V-22" fill="none" stroke="#c42a35" strokeWidth={7} strokeLinejoin="round" /><Rect x={-37} y={-22} width={74} height={52} rx={7} fill="#25356f" stroke="#e9ab2f" strokeWidth={4} /><Circle cy={4} r={9} fill="#e9ab2f" />
    </> : hero === "scout" ? <>
      <Path d="M0 4V-26M0 4L-16-18M0 4L16-18" stroke="#3c9a45" strokeWidth={4} /><Circle cy={-28} r={10} fill="#ff5fa8" /><Circle cx={-17} cy={-20} r={9} fill="#ff9a2e" /><Circle cx={17} cy={-20} r={9} fill="#ffd93b" />
      <Path d="M-27 2H27C27 22 18 34 0 34S-27 22-27 2Z" fill="#ffffff" stroke="#e9ab2f" strokeWidth={4} />
    </> : hero === "rahul" ? <Ellipse rx={32} ry={23} fill="#d9a663" stroke="#a8743c" strokeWidth={3} />
    : hero === "modi" ? <>
      <Rect x={-22} y={-16} width={44} height={34} rx={6} fill="#fbc93d" /><Path d="M-14-17Q0-26 15-17" fill="none" stroke="#38a03c" strokeWidth={6} strokeLinecap="round" />
    </> : <>
      <Rect x={-22} y={-18} width={44} height={38} rx={5} fill="#2fa85a" /><Rect x={-5} y={-18} width={10} height={38} fill="#ffd23f" /><Rect x={-22} y={-4} width={44} height={9} fill="#ffd23f" />
      <Circle cx={-9} cy={-23} r={7} fill="none" stroke="#ff5d73" strokeWidth={5} /><Circle cx={9} cy={-23} r={7} fill="none" stroke="#ff5d73" strokeWidth={5} />
    </>}
  </G>;
}

/** Playable 2D view for devices where the 3D scene cannot start. */
export function BattleSceneFallback({ sceneStateRef, terrainPoints, playerHero, opponentHero, source, onLoad }: {
  sceneStateRef: MutableRefObject<BattleScene3DState>;
  terrainPoints: number[][];
  playerHero: HeroId;
  opponentHero: HeroId;
  source: number;
  onLoad: () => void;
}) {
  "use no memo";
  const { width, height } = useWindowDimensions();
  const [frame, setFrame] = useState<Frame | null>(null);
  useEffect(() => {
    let request = 0, last = 0;
    const tick = (now: number) => {
      if (now - last >= 33) { last = now; setFrame(read(sceneStateRef.current)); }
      request = requestAnimationFrame(tick);
    };
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [sceneStateRef]);

  const k = frame ? width / frame.camera.width : 1;
  const sx = (x: number) => (x - (frame?.camera.x ?? 0)) * k;
  const sy = (y: number) => (y - (frame?.camera.y ?? 0)) * k;
  const ground = frame
    ? `M${sx(0)} ${height + 20} ${frame.ground.map((y, i) => `L${sx(i * 50).toFixed(1)} ${sy(y).toFixed(1)}`).join(" ")} L${sx(3600)} ${height + 20}Z`
    : "";
  const tall = 330 * k;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={source} loading="eager" accessible={false} resizeMode="cover" fadeDuration={0} onLoad={onLoad} onError={() => onLoad()} style={s.fill} />
      {frame && terrainPoints.length > 0 ? (
        <>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Path d={ground} fill="#7a4638" stroke="#67ad42" strokeWidth={26 * k} />
            {frame.guide.map(([x, y], i) => <Circle key={i} cx={sx(x)} cy={sy(y)} r={8 * k} fill="#ffe169" />)}
            {frame.shot.visible ? <Thrown hero={frame.turn ? opponentHero : playerHero} shot={frame.shot} x={sx(frame.shot.x)} y={sy(frame.shot.y)} k={k * (frame.special === "giant" ? giantScale : 1)} /> : null}
          </Svg>
          {frame.bodies.map((body, side) => {
            const lost = frame.winner !== null && frame.winner !== side;
            const jolt = frame.lastHitSide === side ? Math.max(0, 1 - frame.lastHitAge / 0.6) : 0;
            const back = side ? 1 : -1;
            const angle = lost ? back * 88 * Math.min(1, frame.lastHitAge / 0.8) : body.angle + back * 22 * jolt;
            return (
              <Image
                key={side}
                source={battleFighters[side ? opponentHero : playerHero]}
                accessible={false}
                resizeMode="contain"
                fadeDuration={0}
                style={{
                  position: "absolute", left: sx(body.x) - tall / 2, top: sy(body.y) - tall, width: tall, height: tall,
                  transformOrigin: "center bottom", transform: [{ rotate: `${angle.toFixed(2)}deg` }, { scaleX: side ? -1 : 1 }],
                }}
              />
            );
          })}
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({ fill: { width: "100%", height: "100%" } });
