import { battleFighters, rahulKurta } from "./battle-art";
import { wearsOutfits, type HeroId } from "./catalog";
import type { Look } from "./profile-data";

const art = {
  chai: {
    royal: require("../../../assets/podium/shop/fighter-chai-royal.webp"),
    jade: require("../../../assets/podium/shop/fighter-chai-jade.webp"),
    midnight: require("../../../assets/podium/shop/fighter-chai-midnight.webp"),
  },
  rival: {
    royal: require("../../../assets/podium/shop/fighter-rival-royal.webp"),
    jade: require("../../../assets/podium/shop/fighter-rival-jade.webp"),
    midnight: require("../../../assets/podium/shop/fighter-rival-midnight.webp"),
  },
};

export const allLobbyOutfits = [...Object.values(art).flatMap((group) => Object.values(group)), rahulKurta];

export function lobbyFighterArt(hero: HeroId, outfit: Look) {
  if (hero === "rahul" && outfit === "kurta") return rahulKurta;
  return wearsOutfits(hero) && outfit !== "classic" && outfit !== "kurta" ? art[hero][outfit] : battleFighters[hero];
}
