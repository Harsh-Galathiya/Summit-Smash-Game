import { Image } from './game-image';
import { cartoonArt } from '@/game/podium/cartoon-art';
import { SkinSurface } from './skin-surface';
export function LobbyBattleFace({pressed = false, disabled = false}:{pressed?:boolean;disabled?:boolean}) { return <SkinSurface kind={disabled ? 'button-gray' : pressed ? 'button-gold-pressed' : 'button-gold'} corner={20} />; }
export function LobbyFighterFace() { return <SkinSurface kind="panel-purple" corner={14} />; }
export function LobbyShopIcon() { return <Image source={cartoonArt['icon-shop']} accessible={false} resizeMode="contain" style={{width:29,height:29}} />; }
export function LobbyGlyph({name,size}: {name:'check'|'chevron';size:number;color?:string}) {
  return <Image source={cartoonArt[`icon-${name}`]} accessible={false} resizeMode="contain" style={{width:size,height:size}} />;
}
