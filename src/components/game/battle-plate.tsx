import { SkinSurface } from "./skin-surface";

const plates = { player: "panel-purple", cpu: "panel-purple", turn: "panel-purple", adjust: "panel-cream", throw: "button-gold" } as const;

export function BattlePlate({ kind }: { kind: keyof typeof plates }) {
  return <SkinSurface kind={plates[kind]} corner={kind === "throw" ? 16 : 12} />;
}
