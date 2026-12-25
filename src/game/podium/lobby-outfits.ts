import { battleFighters, rahulKurta } from "./battle-art";
import { wearsOutfits, type HeroId } from "./catalog";
import type { Look } from "./profile-data";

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

export const allLobbyOutfits = [...Object.values(art).flatMap((group) => Object.values(group)), rahulKurta];

export function lobbyFighterArt(hero: HeroId, outfit: Look) {
  if (hero === "rahul" && outfit === "kurta") return rahulKurta;
  return wearsOutfits(hero) && outfit !== "classic" && outfit !== "kurta" ? art[hero][outfit] : battleFighters[hero];
}
