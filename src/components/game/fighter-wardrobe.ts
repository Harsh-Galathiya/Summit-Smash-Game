import type { HeroId } from "@/game/podium/catalog";
import { buildCharacter, disposeObjectTree, heroSizes, loadHero, loadProp, type LoadedCharacter } from "./fighter-model";

/**
 * The fighters of the menu screens. Reading and building a model freezes a phone for a moment,
 * so each one is built once (the chosen one during the loading screen, the others right after it) and kept for as long as the game runs.
 */
const built = new Map<HeroId, LoadedCharacter>();
const pending = new Map<HeroId, Promise<LoadedCharacter>>();

export const readyFighter = (hero: HeroId) => built.get(hero);

export function fetchFighter(hero: HeroId): Promise<LoadedCharacter> {
  const known = pending.get(hero);
  if (known) return known;
  const promise = Promise.all([loadHero(hero), loadProp(hero)]).then(([model, prop]) => {
    const character = buildCharacter(model, prop, heroSizes[hero]);
    built.set(hero, character);
    return character;
  });
  pending.set(hero, promise);
  // A failed read may be tried again later.
  promise.catch(() => pending.delete(hero));
  return promise;
}

/** Frees the graphics memory. The models stay in memory and are uploaded again when next drawn. */
export function restFighters() {
  for (const { root } of built.values()) disposeObjectTree(root);
}
