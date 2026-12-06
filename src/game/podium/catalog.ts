import { battleBackdrops } from "./battle-art";

export type HeroId = "chai" | "rival" | "scout";
export type ArenaId = "global" | "dunes" | "pines" | "palace" | "coast";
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
    id: "global" as const,
    name: "Global Arena",
    subtitle: "Terraces & high ground",
    image: battleBackdrops.global,
    sky: "#b1a0e7",
  },
  {
    id: "dunes" as const,
    name: "Sunset Dunes",
    subtitle: "A climb across the mesas",
    image: battleBackdrops.dunes,
    sky: "#e9a071",
  },
  {
    id: "pines" as const,
    name: "Pine Valley",
    subtitle: "The tallest ridge",
    image: battleBackdrops.pines,
    sky: "#a6bdcd",
  },
  {
    id: "palace" as const,
    name: "Rose Palace",
    subtitle: "A pink sandstone courtyard",
    image: battleBackdrops.palace,
    sky: "#b1a0e7",
  },
  {
    id: "coast" as const,
    name: "Palm Coast",
    subtitle: "Sunshine by the turquoise sea",
    image: battleBackdrops.coast,
    sky: "#b1a0e7",
  },
];
