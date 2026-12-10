import { battleHudArt } from '@/game/podium/battle-art';
import { ComponentSurface } from './component-surface';
export function BattlePlate({kind}:{kind:keyof typeof battleHudArt}) { return <ComponentSurface source={battleHudArt[kind]} corner={kind === 'throw' ? 16 : 12} />; }
