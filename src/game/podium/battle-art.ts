import { cartoonArt } from './cartoon-art';
import starterFootAnchors from "../../../assets/podium/battle/foot-anchors.json";
import battlePartLayout from "../../../assets/podium/battle/part-layout.json";

export const battleFighters = {
  chai: require("../../../assets/podium/battle/fighter-chai.webp"),
  rival: require("../../../assets/podium/battle/fighter-rival.webp"),
  scout: require("../../../assets/podium/shop/fighter-scout.webp"),
};
export const battleFighterParts = {
  chai: {
    legL: require("../../../assets/podium/battle/parts/chai-legL.webp"),
    legR: require("../../../assets/podium/battle/parts/chai-legR.webp"),
    armL: require("../../../assets/podium/battle/parts/chai-armL.webp"),
    armR: require("../../../assets/podium/battle/parts/chai-armR.webp"),
    torso: require("../../../assets/podium/battle/parts/chai-torso.webp"),
    head: require("../../../assets/podium/battle/parts/chai-head.webp"),
  },
  rival: {
    legL: require("../../../assets/podium/battle/parts/rival-legL.webp"),
    legR: require("../../../assets/podium/battle/parts/rival-legR.webp"),
    armL: require("../../../assets/podium/battle/parts/rival-armL.webp"),
    armR: require("../../../assets/podium/battle/parts/rival-armR.webp"),
    torso: require("../../../assets/podium/battle/parts/rival-torso.webp"),
    head: require("../../../assets/podium/battle/parts/rival-head.webp"),
  },
} as const;
export const battleFighterPartLayout = battlePartLayout;
const sharedTerrain = require("../../../assets/podium/battle/terrain-palace.webp");
export const battleTerrain = {
  palace: sharedTerrain,
  'great-wall': sharedTerrain,
  'taj-mahal': sharedTerrain,
  'liberty-harbor': sharedTerrain,
  colosseum: sharedTerrain,
  'eiffel-tower': sharedTerrain,
};
export const battleCup = require("../../../assets/podium/battle/cup.webp");
export const battlePauseCrest = cartoonArt['icon-pause'];
export const battleBackdrops = {
  palace: require("../../../assets/ui/locations/palace.webp"),
  'great-wall': require("../../../assets/ui/locations/great-wall.webp"),
  'taj-mahal': require("../../../assets/ui/locations/taj-mahal.webp"),
  'liberty-harbor': require("../../../assets/ui/locations/liberty-harbor.webp"),
  colosseum: require("../../../assets/ui/locations/colosseum.webp"),
  'eiffel-tower': require("../../../assets/ui/locations/eiffel-tower.webp"),
};
export const battleHudArt = {
  player: cartoonArt['panel-purple'],
  cpu: cartoonArt['panel-purple'],
  turn: cartoonArt['panel-purple'],
  adjust: cartoonArt['panel-cream'],
  throw: cartoonArt['button-gold'],
};
export const battleFootAnchors = { ...starterFootAnchors, scout: 353 };
export const battleAvatars = {
  chai: require("../../../assets/podium/battle/avatar-chai.webp"),
  rival: require("../../../assets/podium/battle/avatar-rival.webp"),
  scout: require("../../../assets/podium/shop/avatar-scout.webp"),
};
