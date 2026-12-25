import type { ArenaId } from "./catalog";

/** Animals on the hills: [game x, size in pixels per unit]. The first one sits right on the ridge. */
export const spectatorSpots = [[1870, 74], [985, 58], [2470, 58]] as const;

/** What the arena's animal says when a throw lands next to it. */
export const spectatorCry: Record<ArenaId, string> = {
  palace: "MOO!!", "great-wall": "MY BAMBOO!", "taj-mahal": "HONK!!", "liberty-harbor": "SQUAWK!", colosseum: "MEOW!!", "eiffel-tower": "WOOF!!",
};

/** The animal close enough to be startled by a landing at x, or -1. */
export const startledBy = (x: number) => spectatorSpots.findIndex(([spot]) => Math.abs(spot - x) < 120);
