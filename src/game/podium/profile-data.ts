import { type ArenaId, type HeroId, type RahulLook, arenas, heroes, rahulLooks, wearsOutfits } from "./catalog";
import { outfits, type OutfitId } from "./progression";
import type { Difficulty } from "./battle";

export interface Profile {
  hero: HeroId;
  ownedHeroes: HeroId[];
  arena: ArenaId;
  coins: number;
  gems: number;
  battles: number;
  wins: number;
  streak: number;
  /** Matches lost in a row. The next rival is a little kinder. */
  losses: number;
  lastClaim: string;
  dailyRewardDay: number;
  shake: boolean;
  vibration: boolean;
  sound: boolean;
  music: boolean;
  difficulty: Difficulty;
  outfit: OutfitId;
  ownedOutfits: OutfitId[];
  rahulLook: RahulLook;
}
/** What a fighter has on: an outfit of the shop, or Rahul's kurta. "classic" is everybody's first look. */
export type Look = OutfitId | "kurta";
export const lookOf = (hero: HeroId, { outfit, rahulLook }: Pick<Profile, "outfit" | "rahulLook">): Look =>
  hero === "rahul" && rahulLook === "kurta" ? "kurta" : wearsOutfits(hero) ? outfit : "classic";
export const initial: Profile = {
  hero: "chai",
  ownedHeroes: heroes.filter(hero => hero.cost === 0).map(hero => hero.id),
  arena: "palace",
  coins: 12480,
  gems: 86,
  battles: 0,
  wins: 0,
  streak: 0,
  losses: 0,
  lastClaim: "",
  dailyRewardDay: 0,
  shake: true,
  vibration: true,
  sound: true,
  music: true,
  difficulty: "normal",
  outfit: "classic",
  ownedOutfits: ["classic"],
  rahulLook: "polo",
};
export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export const dailyRewards = [
  { coins: 250, gems: 0 }, { coins: 300, gems: 0 }, { coins: 350, gems: 2 },
  { coins: 400, gems: 0 }, { coins: 450, gems: 0 }, { coins: 500, gems: 0 },
  { coins: 750, gems: 5 },
] as const;
export const dailyBonusView = (profile: Profile, day = localDay()) => {
  const claimed = !!profile.lastClaim && profile.lastClaim >= day;
  const collected = !claimed && profile.dailyRewardDay === dailyRewards.length ? 0 : profile.dailyRewardDay;
  const next = collected % dailyRewards.length;
  return { claimed, collected, next, reward: dailyRewards[next] };
};
export function claimDailyBonus(profile: Profile, day = localDay()): Profile {
  const { claimed, next, reward } = dailyBonusView(profile, day);
  if (claimed) return profile;
  return { ...profile, lastClaim: day, dailyRewardDay: next + 1, coins: profile.coins + reward.coins, gems: profile.gems + reward.gems };
}
export function sanitizeProfile(raw: unknown): Profile {
  if (!raw || typeof raw !== "object") return initial;
  const p = raw as Partial<Profile>;
  const result = { ...initial };
  result.ownedHeroes = heroes
    .filter(hero => hero.cost === 0 || (Array.isArray(p.ownedHeroes) && p.ownedHeroes.includes(hero.id)))
    .map(hero => hero.id);
  if (p.hero && result.ownedHeroes.includes(p.hero)) result.hero = p.hero;
  if (arenas.some((a) => a.id === p.arena)) result.arena = p.arena!;
  for (const field of ["coins", "gems", "battles", "wins", "streak", "losses"] as const)
    if (
      typeof p[field] === "number" &&
      Number.isFinite(p[field]) &&
      p[field]! >= 0
    )
      result[field] = Math.floor(p[field]!);
  if (typeof p.lastClaim === "string" && /^\d{4}-\d{2}-\d{2}$/.test(p.lastClaim)) result.lastClaim = p.lastClaim;
  if (result.lastClaim && typeof p.dailyRewardDay === "number" && Number.isInteger(p.dailyRewardDay) &&
    p.dailyRewardDay >= 1 && p.dailyRewardDay <= dailyRewards.length) result.dailyRewardDay = p.dailyRewardDay;
  if (typeof p.shake === "boolean") result.shake = p.shake;
  for (const field of ["vibration", "sound", "music"] as const) if (typeof p[field] === "boolean") result[field] = p[field];
  if (p.difficulty === "easy" || p.difficulty === "normal" || p.difficulty === "hard") result.difficulty = p.difficulty;
  result.ownedOutfits = ["classic", ...outfits.filter((o) => o.id !== "classic" && Array.isArray(p.ownedOutfits) && p.ownedOutfits.includes(o.id)).map((o) => o.id)];
  if (p.outfit && result.ownedOutfits.includes(p.outfit)) result.outfit = p.outfit;
  if (rahulLooks.some(({ id }) => id === p.rahulLook)) result.rahulLook = p.rahulLook!;
  return result;
}

export function buyOrSelectHero(profile: Profile, id: HeroId): Profile {
  const hero = heroes.find(item => item.id === id);
  if (!hero || profile.hero === id) return profile;
  if (profile.ownedHeroes.includes(id)) return { ...profile, hero: id };
  if (profile.coins < hero.cost) return profile;
  return { ...profile, hero: id, coins: profile.coins - hero.cost, ownedHeroes: [...profile.ownedHeroes, id] };
}

export const coinPacks = [
  { id: "pouch", amount: 500, price: 5 },
  { id: "stash", amount: 1500, price: 15 },
  { id: "vault", amount: 5000, price: 50 },
] as const;

export const diamondPacks = [
  { id: "gem-pouch", amount: 5, price: 600 },
  { id: "gem-stash", amount: 15, price: 1650 },
  { id: "gem-vault", amount: 50, price: 5000 },
] as const;

export function exchangeCoins(profile: Profile, id: (typeof coinPacks)[number]["id"]): Profile {
  const pack = coinPacks.find(item => item.id === id);
  if (!pack || profile.gems < pack.price || !Number.isSafeInteger(profile.coins + pack.amount)) return profile;
  return { ...profile, coins: profile.coins + pack.amount, gems: profile.gems - pack.price };
}

export function exchangeDiamonds(profile: Profile, id: (typeof diamondPacks)[number]["id"]): Profile {
  const pack = diamondPacks.find(item => item.id === id);
  if (!pack || profile.coins < pack.price || !Number.isSafeInteger(profile.gems + pack.amount)) return profile;
  return { ...profile, gems: profile.gems + pack.amount, coins: profile.coins - pack.price };
}
