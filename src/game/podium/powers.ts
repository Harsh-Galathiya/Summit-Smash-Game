import type { HeroId } from "./catalog";

/** Hits given or taken that fill a fighter's weapon power. */
export const powerHits = 3;
/** Every weapon has one power of its own. `label` fits the button, `word` bursts out when it lands. */
export const powers: Record<HeroId, { name: string; label: string; word: string; detail: string }> = {
  chai: { name: "Tea Splash", label: "Splash", word: "SPLOOSH!", detail: "Hot tea flies everywhere, so near is a hit too" },
  rival: { name: "Golden Deal", label: "Steal", word: "KA-CHING!", detail: "Steal health from your rival" },
  scout: { name: "Flower Shield", label: "Shield", word: "BLOOM!", detail: "Flowers guard you: the next hit is halved" },
  santa: { name: "Snow Freeze", label: "Freeze", word: "FREEZE!", detail: "A hit freezes your rival, so you throw again" },
  rahul: { name: "Fire Potato", label: "Fire", word: "ON FIRE!", detail: "A hit burns your rival for two more turns" },
  modi: { name: "Flying Dhokla", label: "Fly", word: "NYOOM!", detail: "Grows wings and steers to your rival" },
};
/** Tea reaches this far from where it lands, in game pixels, and hurts this much close by. */
export const teaReach = 400;
export const teaDamage = 24;
/** Part of the damage that comes back as health. */
export const dealShare = 0.6;
/** A freezing gift is soft, because it wins a second throw. */
export const freezeDamage = 14;
export const burnTurns = 2;
export const burnDamage = 7;
/** Sideways pull of the wings, in game pixels per second squared. */
export const wingForce = 420;
