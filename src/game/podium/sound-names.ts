/** Loudness of each sound: long steady ones are turned down so that everything sits together. */
export const soundLevels = {
  tap: 0.4, swap: 0.5, coin: 0.5, star: 0.5, gift: 0.7, combo: 0.6, stretch: 0.45, whoosh: 0.6, fall: 0.3, land: 0.8,
  bonk: 1, boing: 0.75, hit: 1, splat: 0.9, thud: 0.8, bounce: 0.6, tweet: 0.4, miss: 0.35, win: 0.8, lose: 0.45,
  moo: 0.8, honk: 0.75, squawk: 0.75, meow: 0.8, woof: 0.85,
  power: 0.75, freeze: 0.7, sizzle: 0.7,
} as const;
export type SoundName = keyof typeof soundLevels;
