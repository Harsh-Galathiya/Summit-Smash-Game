import { heroes, type HeroId } from "@/game/podium/catalog";
import { buildCharacter, disposeObjectTree, loadHero, loadProp, type LoadedCharacter } from "./fighter-model";

/**
 * The fighters of the menu screens. Reading and building a model freezes a phone for a moment,
 * so each one is built once, during the loading screen, and kept for as long as the game runs.
 */
const built = new Map<HeroId, LoadedCharacter>();
const pending = new Map<HeroId, Promise<LoadedCharacter>>();

export const readyFighter = (hero: HeroId) => built.get(hero);

export function fetchFighter(hero: HeroId): Promise<LoadedCharacter> {
  const known = pending.get(hero);
  if (known) return known;
  const promise = Promise.all([loadHero(hero), loadProp(hero)]).then(([model, prop]) => {
    const character = buildCharacter(model, prop);
    built.set(hero, character);
    return character;
  });
  pending.set(hero, promise);
  // A failed read may be tried again later.
  promise.catch(() => pending.delete(hero));
  return promise;
}

const breathe = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Builds all fighters one at a time, the chosen one first, with pauses for touches and animation. */
export async function prepareFighters(first: HeroId, onReady: (count: number) => void) {
  const order = [first, ...heroes.map(({ id }) => id).filter((id) => id !== first)];
  for (let i = 0; i < order.length; i++) {
    // A fighter that cannot be built is shown as a picture, so it must not hold up the game.
    await fetchFighter(order[i]).catch(() => {});
    onReady(i + 1);
    await breathe(30);
  }
}

/** Frees the graphics memory. The models stay in memory and are uploaded again when next drawn. */
export function restFighters() {
  for (const { root } of built.values()) disposeObjectTree(root);
}
