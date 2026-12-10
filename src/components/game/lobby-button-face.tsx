import { View } from 'react-native';
import { SkinSurface } from './skin-surface';
export function LobbyButtonFace({ kind, pressed = false }: { kind: 'coins' | 'gems' | 'help' | 'settings'; pressed?: boolean }) {
  return <View pointerEvents="none" style={{ position:'absolute', inset:0, transform:[{scale:pressed ? 0.96 : 1}] }}>
    <SkinSurface kind={kind === 'coins' || kind === 'gems' ? 'wallet' : 'utility'} corner={16} />
  </View>;
}
