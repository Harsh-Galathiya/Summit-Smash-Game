import type { Difficulty } from "./battle";
import { rankFor, ranks } from "./ranks";
import type { SpecialId } from "./specials";

/** How strong the computer is in one match. */
export type Challenge = {
  /** The player's level, or 0 for a match outside the climb. */
  level: number;
  /** Full spread of the computer's aim: angle (degrees) and power (%), how fast it learns, and how good it may get. */
  aim: { angle: number; power: number; learn: number; best: number };
  /** Trick throws the computer has, one of each. */
  tricks: SpecialId[];
  /** Whether the computer uses the power of its weapon. */
  power: boolean;
  /** Largest change of the wind between two throws. */
  gust: number;
};

/** Aim spread (degrees) at the start of each level, and once more for players far beyond the last one. */
const climb = [...ranks.map(({ wins }) => wins), 80].map((wins, i) => ({ wins, angle: [23, 20, 17, 14.5, 12.5, 11, 9.5, 8.5][i] }));
/** The setting "Rival skill" makes the whole climb gentler or steeper. */
const skill: Record<Difficulty, { spread: number; tricks: number }> = {
  easy: { spread: 1.3, tricks: -2 }, normal: { spread: 1, tricks: 0 }, hard: { spread: 0.75, tricks: 1 },
};
const trickLevels: [level: number, trick: SpecialId][] = [[2, "giant"], [4, "dizzy"], [5, "bouncy"]];
const powerLevel = 3;
const gustyLevel = 6;
/** Each lost match in a row makes the next rival this much less exact, up to three times. */
const mercy = 0.15;

/** Every win makes the next rival a little better; losing again and again makes it kinder. */
export function challengeFor(wins: number, losses: number, difficulty: Difficulty): Challenge {
  const { level } = rankFor(wins), { spread, tricks } = skill[difficulty];
  const at = Math.max(0, climb.findLastIndex((step) => wins >= step.wins)), from = climb[at], to = climb[at + 1] ?? from;
  const part = to === from ? 0 : (wins - from.wins) / (to.wins - from.wins);
  const angle = (from.angle + (to.angle - from.angle) * part) * spread * (1 + mercy * Math.min(3, losses));
  return {
    level,
    aim: { angle, power: angle * 1.85, learn: 0.95, best: 0.72 },
    tricks: trickLevels.filter(([from]) => level + tricks >= from).map(([, trick]) => trick),
    power: level + tricks >= powerLevel,
    gust: level >= gustyLevel ? 2 : 1,
  };
}

/** What is new at a level, told when the player reaches it. */
export const levelNews = ["", "Rivals can now throw Giant!", "Rivals now use their weapon power!", "Rivals can now make you Dizzy!", "Rivals can now throw Bouncy!", "Watch out: the wind gets wild!", "Only the best rivals are left!"];
/** Extra coins for beating a rival of this level. */
export const levelCoins = (level: number) => Math.max(0, level - 1) * 10;
