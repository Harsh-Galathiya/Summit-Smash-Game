import { StyleSheet, View, type ViewStyle } from 'react-native';
import { arenaUiSlices } from '@/game/podium/arena-ui-art';
import { popupUiSlices } from '@/game/podium/popup-ui-art';
import { Image } from './game-image';

const frames = { ...arenaUiSlices, ...popupUiSlices };

/** Shared faceted frames. Preserve corner proportions while straight edges stretch. */
export function IllustratedFrame({ kind, corner = 16 }: { kind: keyof typeof frames; corner?: number }) {
  return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
    {frames[kind].map((source, index) => {
      const row = Math.floor(index / 3), col = index % 3;
      const style: ViewStyle = {
        position: 'absolute',
        ...(col === 0 ? { left: 0, width: corner } : col === 2 ? { right: 0, width: corner } : { left: corner - 0.5, right: corner - 0.5 }),
        ...(row === 0 ? { top: 0, height: corner } : row === 2 ? { bottom: 0, height: corner } : { top: corner - 0.5, bottom: corner - 0.5 }),
      };
      return <View key={index} style={style}><Image source={source} loading="eager" resizeMode="stretch" fadeDuration={0} accessible={false} style={s.fill} /></View>;
    })}
  </View>;
}
const s = StyleSheet.create({ fill: { width: '100%', height: '100%' } });
