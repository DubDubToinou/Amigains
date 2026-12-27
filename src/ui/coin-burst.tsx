import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useProgress } from './hooks';
import { useColors } from './theme';

const FLIGHT_MS = 1700;
const MAX_COINS = 14;

let show: ((coins: number) => void) | null = null;

/** Fait monter des pièces vers le haut de l'écran. Sans effet si le téléphone réduit les animations. */
export function celebrateCoins(coins: number) {
  if (coins <= 0) return;
  void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
    if (!reduced) show?.(coins);
  });
}

/** Lance les pièces quand un geste fait sur cet écran rapporte des jetons. */
export function useCoinGains() {
  const { earned } = useProgress();
  const before = useRef(earned);
  useEffect(() => {
    const won = earned - before.current;
    before.current = earned;
    celebrateCoins(won);
  }, [earned]);
}

/** Calque des pièces, posé une seule fois au-dessus de tous les écrans. */
export function CoinBurst() {
  const [burst, setBurst] = useState<{ id: number; count: number } | null>(null);
  useEffect(() => {
    show = (coins) => setBurst((b) => ({ id: (b?.id ?? 0) + 1, count: Math.min(MAX_COINS, 4 + Math.ceil(coins / 10)) }));
    return () => {
      show = null;
    };
  }, []);
  return burst ? <Flight key={burst.id} count={burst.count} onEnd={() => setBurst(null)} /> : null;
}

function Flight({ count, onEnd }: { count: number; onEnd: () => void }) {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const [t] = useState(() => new Animated.Value(0));
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });
  useEffect(() => {
    const run = Animated.timing(t, { toValue: 1, duration: FLIGHT_MS, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' });
    run.start(({ finished }) => {
      if (finished) end.current();
    });
    return () => run.stop();
  }, [t]);

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {Array.from({ length: count }, (_, i) => {
        // Départs échelonnés et places réparties : les pièces ne montent pas en bloc.
        const from = (i / count) * 0.4;
        const at = (k: number) => from + k * 0.6;
        const side = ((i * 37) % 100) / 100 - 0.5;
        const size = 24 + ((i * 7) % 3) * 6;
        const move = (outputRange: number[]) => t.interpolate({ inputRange: [at(0), at(0.2), at(0.6), at(1)], outputRange, extrapolate: 'clamp' });
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute', left: width / 2 - size / 2, top: height * 0.68, width: size, height: size, borderRadius: size / 2,
              backgroundColor: c.goldFill, borderWidth: 2, borderColor: '#8A6100', alignItems: 'center', justifyContent: 'center',
              opacity: move([0, 1, 1, 0]),
              transform: [
                { translateX: move([0, side * width * 0.35, side * width * 0.6, side * width * 0.3]) },
                { translateY: move([0, -height * 0.08, -height * 0.36, -height * 0.66]) },
                { scaleX: move([1, 0.35, 1, 0.5]) },
              ],
            }}>
            <View style={{ width: size * 0.5, height: size * 0.5, borderRadius: size / 4, borderWidth: 2, borderColor: '#8A6100' }} />
          </Animated.View>
        );
      })}
    </View>
  );
}
