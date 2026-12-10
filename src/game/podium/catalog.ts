import { battleBackdrops } from "./battle-art";

export type HeroId = "chai" | "rival" | "scout";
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
  { id: "scout" as const, name: "Saffron Scout", tag: "A steady aim and a quick smile.", cost: 6000 },
];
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
