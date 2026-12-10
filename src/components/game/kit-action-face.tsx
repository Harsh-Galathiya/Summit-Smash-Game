import { SkinSurface } from './skin-surface';
export type ActionTone = 'gold' | 'green' | 'blue' | 'gray' | 'red';
export function KitActionFace({ tone, pressed = false }: { tone: ActionTone; pressed?: boolean }) {
  return <SkinSurface kind={tone === 'gold' && pressed ? 'button-gold-pressed' : `button-${tone}`} corner={18} />;
}
