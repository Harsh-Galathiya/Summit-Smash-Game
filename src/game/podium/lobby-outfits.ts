import { battleFighters } from "./battle-art";
import type { HeroId } from "./catalog";
import type { OutfitId } from "./progression";

const art = {
  chai: {
    royal: require("../../../assets/podium/outfits/chai-royal.webp"),
    jade: require("../../../assets/podium/outfits/chai-jade.webp"),
    midnight: require("../../../assets/podium/outfits/chai-midnight.webp"),
  },
  rival: {
    royal: require("../../../assets/podium/outfits/rival-royal.webp"),
    jade: require("../../../assets/podium/outfits/rival-jade.webp"),
    midnight: require("../../../assets/podium/outfits/rival-midnight.webp"),
  },
};

export const allLobbyOutfits = Object.values(art).flatMap((group) => Object.values(group));

export function lobbyFighterArt(hero: HeroId, outfit: OutfitId) {
  return hero === "scout" || outfit === "classic" ? battleFighters[hero] : art[hero][outfit];
}
