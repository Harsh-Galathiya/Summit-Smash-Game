import { battleBackdrops } from "./battle-art";

export type HeroId = "chai" | "rival" | "scout" | "santa" | "rahul" | "modi";
export type ArenaId = "palace" | "great-wall" | "taj-mahal" | "liberty-harbor" | "colosseum" | "eiffel-tower";
export const heroes = [
  {
    id: "chai" as const,
    name: "Chai Commander",
    tag: "A small cup. A big personality.",
    cost: 0,
  },
  {
    id: "rival" as const,
    name: "Chai Rival",
    tag: "A cool head. A powerful toss.",
    cost: 0,
  },
  { id: "scout" as const, name: "Didi Dhamaka", tag: "Blue border, big smile, unstoppable flower pot.", cost: 6000 },
  { id: "santa" as const, name: "Santa Dhoom", tag: "Big belly, bigger laugh, flying presents.", cost: 0 },
  { id: "rahul" as const, name: "Rahul", tag: "Warm smile, long stride, hot potatoes.", cost: 0 },
  { id: "modi" as const, name: "Narendra Modi", tag: "Big smile, sharp jacket, bouncy dhokla.", cost: 0 },
];
/** What each fighter throws. */
export const weapons: Record<HeroId, string> = {
  chai: "Royal chai cup", rival: "Golden briefcase", scout: "Flower pot", santa: "Christmas present", rahul: "Hot potato", modi: "Bouncy dhokla",
};
/** Rahul brings two sets of clothes, both free. */
export const rahulLooks = [
  { id: "polo" as const, name: "Polo", color: "#f4f1ea" },
  { id: "kurta" as const, name: "Kurta", color: "#2a2b36" },
];
export type RahulLook = (typeof rahulLooks)[number]["id"];
/** Fighters who do not wear the outfits of the shop. */
export const signatureLooks: Partial<Record<HeroId, string>> = {
  scout: "Didi Dhamaka always wears her blue-border sari.",
  santa: "Santa Dhoom never takes off his red suit.",
  rahul: "Rahul packs a polo and a kurta.",
  modi: "Narendra Modi never travels without his saffron jacket.",
};
export const wearsOutfits = (hero: HeroId): hero is "chai" | "rival" => !signatureLooks[hero];
/** Rivals come one after another: beat one to meet the next, lose and it is a rematch. */
export function rivalFor(hero: HeroId, wins: number): HeroId {
  const order: HeroId[] = ["rival", "santa", "scout", "rahul", "modi", "chai"];
  const others = order.filter((id) => id !== hero);
  return others[wins % others.length];
}
/** The two fighters of a match between friends, or null when the player meets the computer. */
export function friendFighters({ p1, p2 }: { p1?: string; p2?: string }): [HeroId, HeroId] | null {
  const known = (id?: string): id is HeroId => heroes.some((hero) => hero.id === id);
  // Every fighter has one 3D model, so nobody can fight himself.
  return known(p1) && known(p2) && p1 !== p2 ? [p1, p2] : null;
}
export const heroName = (id: HeroId) => heroes.find((hero) => hero.id === id)!.name;
export const arenas = [
  {
    id: "palace" as const,
    name: "Indian Palace",
    subtitle: "A colourful royal courtyard",
    image: battleBackdrops.palace,
    sky: "#b1a0e7",
  },
  {
    id: "great-wall" as const,
    name: "Great Wall",
    subtitle: "Sunset above the mountain wall",
    image: battleBackdrops['great-wall'],
    sky: "#b58cf2",
  },
  {
    id: "taj-mahal" as const,
    name: "Taj Mahal",
    subtitle: "A sunset reflection garden",
    image: battleBackdrops['taj-mahal'],
    sky: "#b58cf2",
  },
  {
    id: "liberty-harbor" as const,
    name: "Liberty Harbor",
    subtitle: "Blue skies by the Statue of Liberty",
    image: battleBackdrops['liberty-harbor'],
    sky: "#38b5ed",
  },
  {
    id: "colosseum" as const,
    name: "Colosseum",
    subtitle: "Roman ruins under blue skies",
    image: battleBackdrops.colosseum,
    sky: "#38b5ed",
  },
  {
    id: "eiffel-tower" as const,
    name: "Eiffel Tower",
    subtitle: "A Parisian sunset by the Seine",
    image: battleBackdrops['eiffel-tower'],
    sky: "#b58cf2",
  },
];
