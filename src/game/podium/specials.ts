export type SpecialId = "giant" | "bouncy" | "dizzy";
/** What a throw can carry: a trick, or the power of the fighter's own weapon. */
export type ThrowId = SpecialId | "power";

/** Trick throws. Each one can be used once per match. */
export const specials: { id: SpecialId; name: string; detail: string }[] = [
  { id: "giant", name: "Giant", detail: "Giant throw: huge, easy to land, +10 damage" },
  { id: "bouncy", name: "Bouncy", detail: "Bouncy throw: jumps twice, +5 damage per bounce" },
  { id: "dizzy", name: "Dizzy", detail: "Dizzy throw: your rival sees stars and aims badly" },
];

export const giantScale = 1.8;
export const giantDamage = 10;
export const bounceDamage = 5;
export const maxBounces = 2;
export const dizzyDamage = 18;
/** How much worse a dizzy fighter aims. */
export const dizzyAim = 2.4;
