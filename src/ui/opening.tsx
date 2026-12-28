import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { glide, type Track } from '@/lib/opening';
import { A_IN_NAME, MIGAINS, START, TALL, TOP, WORD } from './brand-shapes';
import { dark } from './theme';

/** Durée totale, avec un court arrêt sur le logo. */
const END = 2000;
const NATIVE = Platform.OS !== 'web';
const LEAVE_MS = 260;

// Toutes les mesures sont dans l'unité du logo (assets/images/logo.svg), ramenées en points par une échelle.
/** Échelle du A sur l'écran de démarrage du téléphone (splash-icon.png, 140 points de large) : l'animation part exactement de là. */
const SPLASH = (140 / 512) * 0.8;
const LOGO = 0.32;
const BOX = 512 * LOGO;
/** Du centre du A à son pied droit, où se cache le bord d'où sort le nom. */
const FOOT = 110;
const PLATE_IN = 150;

const A_WIDTH = 288 * A_IN_NAME;
const GAP = 18;
const NAME = A_WIDTH + GAP + WORD;

/** Ouverture animée : part du A de l'écran de démarrage, déploie le nom, finit sur le logo. Un appui la passe. */
export function OpeningScreen({ ready, onEnd }: { ready: boolean; onEnd: () => void }) {
  const { width } = useWindowDimensions();
  const [t] = useState(() => new Animated.Value(0));
  const [out] = useState(() => new Animated.Value(0));
  const [played, setPlayed] = useState(false);
  const end = useRef(onEnd);
  useEffect(() => {
    end.current = onEnd;
  });

  const start = useCallback(() => {
    SplashScreen.hide();
    void AccessibilityInfo.isReduceMotionEnabled().catch(() => false).then((reduced) => {
      if (reduced) return setPlayed(true);
      Animated.timing(t, { toValue: END, duration: END, easing: Easing.linear, useNativeDriver: NATIVE }).start(() => setPlayed(true));
    });
  }, [t]);

  // Le logo reste affiché tant que les données de l'app ne sont pas chargées.
  useEffect(() => {
    if (!played || !ready) return;
    const run = Animated.timing(out, { toValue: 1, duration: LEAVE_MS, easing: Easing.in(Easing.quad), useNativeDriver: NATIVE });
    run.start(({ finished }) => {
      if (finished) end.current();
    });
    return () => run.stop();
  }, [played, ready, out]);

  const move = (track: Track) => t.interpolate({ ...glide(track), extrapolate: 'clamp' });
  const k = Math.min(300, width - 56) / NAME; // Points par unité, pour le nom.
  const small = k * A_IN_NAME;
  const slot = (-NAME / 2 + A_WIDTH / 2) * k;
  const wordLeft = (-NAME / 2 + A_WIDTH + GAP) * k;
  const baseline = 172 * small;

  const x: Track = [[140, 0], [620, slot], [1080, slot], [1480, 0]];
  const scale: Track = [[140, SPLASH], [620, small], [1080, small], [1480, LOGO], [1600, LOGO], [1680, LOGO * 1.07], [1800, LOGO]];
  const edge: Track = [[140, FOOT * SPLASH], [620, slot + FOOT * small], [1080, slot + FOOT * small], [1480, FOOT * LOGO]];
  const hidden = -(WORD + GAP + 40) * k;
  const word: Track = [[140, hidden], [620, 0], [1080, 0], [1480, hidden]];
  // La barre dépasse du A, puis les deux disques viennent s'y serrer.
  const bar: Track = [[1340, 0.44], [1600, 1]];
  const plate = (side: number): Track => [[1380, side * PLATE_IN * LOGO], [1640, 0]];
  const plateOpacity: Track = [[1380, 0], [1480, 1]];

  const piece = (d: React.ReactNode) => <Svg width={BOX} height={BOX} viewBox="0 4 512 512">{d}</Svg>;

  return (
    <Animated.View
      onLayout={start}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { backgroundColor: dark.bg, opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlayed(true)}>
        <Animated.View style={[styles.center, { transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }) }] }]}>
          <Animated.View style={[styles.window, { top: -TALL * k, width, height: TALL * k * 2, transform: [{ translateX: move(edge) }] }]}>
            {/* Le bord de la fenêtre avance avec le A : on retire ce décalage pour que les lettres gardent leur place. */}
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: Animated.multiply(move(edge), -1) }] }]}>
              <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: move(word) }] }]}>
                <View style={{ position: 'absolute', left: wordLeft, top: TALL * k + baseline + TOP * k }}>
                  <Svg width={WORD * k} height={TALL * k} viewBox={`${START} ${TOP} ${WORD} ${TALL}`}>
                    <Path d={MIGAINS} fill={dark.text} />
                  </Svg>
                </View>
              </Animated.View>
            </Animated.View>
          </Animated.View>
          <Animated.View
            // Dessiné à sa plus grande taille puis réduit, pour rester net.
            style={[styles.logo, { transform: [{ translateX: move(x) }, { scale: move(scale.map(([ms, v]) => [ms, v / LOGO]) as Track) }] }]}>
            <Animated.View style={[styles.piece, { transform: [{ scaleX: move(bar) }] }]}>
              {piece(<Path d="M96 300H416" stroke={dark.accent} strokeWidth={38} />)}
            </Animated.View>
            {[-1, 1].map((side) => (
              <Animated.View key={side} style={[styles.piece, { opacity: move(plateOpacity), transform: [{ translateX: move(plate(side)) }] }]}>
                {piece(<Rect x={side < 0 ? 70 : 396} y={232} width={46} height={136} rx={18} fill={dark.accent} />)}
              </Animated.View>
            ))}
            <View style={styles.piece}>
              {piece(<Path d="M185 300H327" stroke={dark.accent} strokeWidth={38} />)}
            </View>
            <View style={styles.piece}>
              {piece(<Path d="M146 398 256 122 366 398" fill="none" stroke={dark.accent} strokeWidth={68} strokeLinecap="round" strokeLinejoin="round" />)}
            </View>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  center: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  window: { position: 'absolute', left: 0, overflow: 'hidden' },
  logo: { position: 'absolute', left: -BOX / 2, top: -BOX / 2, width: BOX, height: BOX },
  piece: { position: 'absolute', left: 0, top: 0 },
});
