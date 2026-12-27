import { useState } from 'react';
import { Animated, PanResponder } from 'react-native';

import { tr } from '@/i18n';

/** Rond opaque à poser sur un visage. Il se déplace au doigt, et fait partie de l'image partagée. */
export function FaceMask({ size = 74, x, y }: { size?: number; x: number; y: number }) {
  const [pos] = useState(() => new Animated.ValueXY({ x, y }));
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => pos.extractOffset(),
      onPanResponderMove: (_e, g) => pos.setValue({ x: g.dx, y: g.dy }),
      onPanResponderRelease: () => pos.flattenOffset(),
      onPanResponderTerminate: () => pos.flattenOffset(),
    }));
  return (
    <Animated.View
      {...pan.panHandlers} accessible accessibilityLabel={tr('Cache-visage, à faire glisser')}
      style={{
        position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: '#087546',
        borderWidth: 3, borderColor: '#3FB583', transform: pos.getTranslateTransform(),
      }}
    />
  );
}
