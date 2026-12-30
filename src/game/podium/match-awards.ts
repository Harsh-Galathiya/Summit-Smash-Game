import type { Battle } from "./battle";
import { levelCoins } from "./challenge";

type MatchAwards = { stars: number; title: string; bonuses: { label: string; coins: number }[]; coins: number; tip: string };

const maxBonus = 100;

/** Stars, a silly title and small coin bonuses, so every match ends with something to beat. */
export function matchAwards(battle: Pick<Battle, "winner" | "hp" | "hits" | "shots" | "headshots" | "trickHits" | "bestCombo" | "startles" | "misses"> & { challenge?: Battle["challenge"] }): MatchAwards {
  const won = battle.winner === 0, health = battle.hp[0];
  const stars = won ? 1 + Number(health >= 40) + Number(health >= 74) : 0;
  const level = battle.challenge?.level ?? 0, climb = won ? levelCoins(level) : 0;
  const bonuses = [
    { label: `Headshot ×${battle.headshots}`, coins: battle.headshots * 10 },
    { label: `Trick hit ×${battle.trickHits}`, coins: battle.trickHits * 10 },
    { label: `Combo ×${battle.bestCombo}`, coins: battle.bestCombo >= 2 ? battle.bestCombo * 5 : 0 },
    { label: "3 stars", coins: stars === 3 ? 20 : 0 },
    { label: "Animal scare", coins: battle.startles ? 5 : 0 },
  ].filter(({ coins }) => coins > 0);
  const title = won
    ? health === 100 ? "Untouchable!"
      : battle.headshots >= 2 ? "Headshot Hero!"
      : battle.trickHits >= 2 ? "Trick Master!"
      : health <= 26 ? "Phew! By a whisker!"
      : battle.shots === battle.hits ? "Never misses!"
      : "Summit Champion!"
    : battle.hp[1] <= 26 ? "So close!"
      : battle.hits === 0 ? "You scared the clouds!"
      : battle.startles ? "The animals want a word…"
      : "Brave bonker!";
  const { ridge, short, far } = battle.misses;
  const most = Math.max(ridge, short, far);
  const tip = most === 0 ? "Go for the head: it does more damage."
    : ridge === most ? "Aim higher to clear the ridge."
    : short === most ? "Pull a little further for more power."
    : "Pull a little less: you threw too far.";
  const earned = Math.min(maxBonus, bonuses.reduce((sum, { coins }) => sum + coins, 0));
  // Stronger rivals pay more, on top of the skill bonuses.
  if (climb) bonuses.unshift({ label: `Level ${level} rival`, coins: climb });
  return { stars, title, bonuses, coins: earned + climb, tip };
}
