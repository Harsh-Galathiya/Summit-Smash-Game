/** Titles earned by winning. Each one is close enough to the next to be worth another match. */
export const ranks = [
  { wins: 0, title: "Rookie" }, { wins: 2, title: "Bonk Buddy" }, { wins: 5, title: "Ridge Rascal" }, { wins: 10, title: "Bonk Expert" },
  { wins: 18, title: "Trick Wizard" }, { wins: 30, title: "Summit Star" }, { wins: 50, title: "Bonk Legend" },
] as const;

export function rankFor(wins: number) {
  let level = 0;
  while (level + 1 < ranks.length && wins >= ranks[level + 1].wins) level++;
  const rank = ranks[level], next = ranks[level + 1];
  return {
    level: level + 1,
    title: rank.title,
    toNext: next ? next.wins - wins : 0,
    progress: next ? (wins - rank.wins) / (next.wins - rank.wins) : 1,
  };
}
