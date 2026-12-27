import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { END, glide, moment, type Opening, type Track } from '@/lib/opening';
import { dark } from './theme';

/** « unfold » : le nom sort du A puis y rentre. « sweep » : tout arrive de droite à gauche. */
const OPENING: Opening = 'unfold';

const NATIVE = Platform.OS !== 'web';
const LEAVE_MS = 260;

// Toutes les mesures sont dans l'unité du logo (assets/images/logo.svg), ramenées en points par une échelle.
/** Échelle du A sur l'écran de démarrage du téléphone (splash-icon.png, 140 points de large) : l'animation part exactement de là. */
const SPLASH = (140 / 512) * 0.8;
const LOGO = 0.32;
const BOX = 512 * LOGO;
/** Hauteur d'une capitale de Gabarito rapportée à celle du A du logo. */
const A_IN_NAME = 204.3 / 344;
/** Du centre du A à son pied droit, où se cache le bord d'où sort le nom. */
const FOOT = 110;
const PLATE_IN = 150;

/** « migains » en Gabarito ExtraBold, tracé pour ne pas attendre le chargement de la police. */
const LETTERS = [
  { x: 206.7, w: 224.7, d: 'M206.7 0.0V-147.0H242.7L252.3 -116.7L234.6 -118.5Q242.1 -126.9 251.8 -134.2Q261.6 -141.6 273.3 -146.2Q285.0 -150.9 297.9 -150.9Q312.3 -150.9 321.1 -145.8Q330.0 -140.7 334.8 -132.1Q339.6 -123.6 341.5 -112.8Q343.5 -102.0 343.5 -90.3V0.0H294.9V-84.6Q294.9 -96.0 291.3 -99.6Q287.7 -103.2 282.0 -103.2Q273.9 -103.2 266.2 -98.8Q258.6 -94.5 250.8 -86.7L240.3 -111.0H255.3V0.0ZM382.5 0.0V-84.6Q382.5 -96.0 379.0 -99.6Q375.6 -103.2 369.9 -103.2Q362.1 -103.2 354.3 -98.8Q346.5 -94.5 338.7 -86.7L322.8 -118.5Q330.3 -126.9 340.0 -134.2Q349.8 -141.6 361.5 -146.2Q373.2 -150.9 385.8 -150.9Q400.2 -150.9 409.2 -145.8Q418.2 -140.7 423.0 -132.1Q427.8 -123.6 429.6 -112.8Q431.4 -102.0 431.4 -90.3V0.0Z' },
  { x: 451.5, w: 56.1, d: 'M504.0 0.0H455.1V-147.0H504.0ZM451.5 -193.5Q451.5 -206.4 459.3 -214.1Q467.1 -221.7 479.7 -221.7Q492.6 -221.7 500.1 -214.1Q507.6 -206.4 507.6 -193.5Q507.6 -181.2 500.1 -173.6Q492.6 -165.9 479.7 -165.9Q467.1 -165.9 459.3 -173.6Q451.5 -181.2 451.5 -193.5Z' },
  { x: 522.0, w: 151.5, d: 'M596.1 60.3Q584.4 60.3 571.9 56.7Q559.5 53.1 548.8 44.9Q538.2 36.6 531.6 22.5L528.9 17.1L563.4 0.0Q570.6 11.1 577.9 15.9Q585.3 20.7 596.7 20.7Q609.0 20.7 616.9 12.8Q624.9 4.8 624.9 -11.1V-53.4H627.9V-107.1H624.9L637.5 -147.0H673.5V-21.9Q673.5 4.2 664.5 22.5Q655.5 40.8 638.2 50.5Q621.0 60.3 596.1 60.3ZM589.5 -7.5Q570.0 -7.5 554.7 -16.6Q539.4 -25.8 530.7 -42.0Q522.0 -58.2 522.0 -78.9Q522.0 -99.6 530.5 -115.9Q539.1 -132.3 554.1 -141.6Q569.1 -150.9 588.6 -150.9Q606.6 -150.9 620.1 -141.8Q633.6 -132.6 641.2 -116.5Q648.9 -100.5 648.9 -78.9Q648.9 -56.4 641.5 -40.4Q634.2 -24.3 620.8 -15.9Q607.5 -7.5 589.5 -7.5ZM599.4 -50.1Q611.4 -50.1 619.3 -58.3Q627.3 -66.6 627.3 -78.9Q627.3 -91.8 619.3 -100.0Q611.4 -108.3 599.4 -108.3Q587.1 -108.3 579.1 -100.0Q571.2 -91.8 571.2 -78.9Q571.2 -66.6 579.1 -58.3Q587.1 -50.1 599.4 -50.1Z' },
  { x: 690.6, w: 136.5, d: 'M743.7 3.9Q728.1 3.9 716.1 -2.2Q704.1 -8.4 697.3 -19.6Q690.6 -30.9 690.6 -45.3Q690.6 -60.9 697.9 -71.8Q705.3 -82.8 717.4 -88.7Q729.6 -94.5 744.3 -94.5Q766.2 -94.5 780.0 -84.4Q793.8 -74.4 798.0 -54.9L778.2 -59.4V-92.7Q778.2 -100.2 772.8 -105.6Q767.4 -111.0 756.0 -111.0Q747.9 -111.0 737.4 -108.9Q726.9 -106.8 715.2 -101.1L701.4 -135.6Q714.6 -142.2 730.5 -146.6Q746.4 -150.9 763.5 -150.9Q784.2 -150.9 798.4 -143.4Q812.7 -135.9 819.9 -122.2Q827.1 -108.6 827.1 -90.0V0.0H786.3L777.0 -29.1L798.0 -35.7Q793.5 -17.4 780.1 -6.7Q766.8 3.9 743.7 3.9ZM760.2 -29.1Q768.6 -29.1 773.7 -33.6Q778.8 -38.1 778.8 -45.3Q778.8 -52.2 773.7 -56.7Q768.6 -61.2 760.2 -61.2Q751.2 -61.2 746.2 -56.7Q741.3 -52.2 741.3 -45.3Q741.3 -38.1 746.2 -33.6Q751.2 -29.1 760.2 -29.1Z' },
  { x: 846.9, w: 56.1, d: 'M899.4 0.0H850.5V-147.0H899.4ZM846.9 -193.5Q846.9 -206.4 854.7 -214.1Q862.5 -221.7 875.1 -221.7Q888.0 -221.7 895.5 -214.1Q903.0 -206.4 903.0 -193.5Q903.0 -181.2 895.5 -173.6Q888.0 -165.9 875.1 -165.9Q862.5 -165.9 854.7 -173.6Q846.9 -181.2 846.9 -193.5Z' },
  { x: 925.5, w: 139.8, d: 'M1017.9 -150.9Q1032.6 -150.9 1041.9 -145.8Q1051.2 -140.7 1056.3 -132.1Q1061.4 -123.6 1063.3 -112.8Q1065.3 -102.0 1065.3 -90.3V0.0H1016.7V-84.6Q1016.7 -96.0 1013.1 -99.6Q1009.5 -103.2 1002.6 -103.2Q997.5 -103.2 991.8 -101.2Q986.1 -99.3 980.5 -95.5Q975.0 -91.8 969.6 -86.7L959.1 -111.0H974.1V0.0H925.5V-147.0H961.5L971.1 -116.7L953.4 -118.5Q960.9 -126.9 970.9 -134.2Q981.0 -141.6 992.8 -146.2Q1004.7 -150.9 1017.9 -150.9Z' },
  { x: 1081.2, w: 125.4, d: 'M1144.8 4.8Q1126.5 4.8 1110.7 -1.9Q1095.0 -8.7 1081.2 -25.5L1107.0 -52.2Q1117.5 -42.0 1127.5 -37.5Q1137.6 -33.0 1148.4 -33.0Q1153.8 -33.0 1157.4 -35.2Q1161.0 -37.5 1161.0 -40.8Q1161.0 -43.8 1158.7 -45.9Q1156.5 -48.0 1149.7 -50.1Q1143.0 -52.2 1130.1 -55.5Q1106.4 -61.5 1095.3 -72.8Q1084.2 -84.0 1084.2 -102.3Q1084.2 -115.8 1091.4 -127.0Q1098.6 -138.3 1112.1 -145.0Q1125.6 -151.8 1143.9 -151.8Q1165.8 -151.8 1181.1 -143.7Q1196.4 -135.6 1206.6 -124.2L1178.1 -98.7Q1170.9 -105.0 1161.1 -108.9Q1151.4 -112.8 1140.0 -112.8Q1134.0 -112.8 1130.1 -110.8Q1126.2 -108.9 1126.2 -105.3Q1126.2 -102.0 1131.4 -99.4Q1136.7 -96.9 1153.2 -93.0Q1180.5 -86.4 1192.8 -74.8Q1205.1 -63.3 1205.1 -43.8Q1205.1 -29.4 1197.4 -18.4Q1189.8 -7.5 1176.1 -1.4Q1162.5 4.8 1144.8 4.8Z' },
];
const FIRST = LETTERS[0].x;
const LAST = LETTERS[LETTERS.length - 1];
const WORD = LAST.x + LAST.w - FIRST;
const A_WIDTH = 288 * A_IN_NAME;
const GAP = 18;
const NAME = A_WIDTH + GAP + WORD;
const TOP = -222;
const TALL = 284;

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
      Animated.timing(t, { toValue: END[OPENING], duration: END[OPENING], easing: Easing.linear, useNativeDriver: NATIVE }).start(() => setPlayed(true));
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
  const letterLeft = (i: number) => wordLeft + (LETTERS[i].x - FIRST) * k;

  const unfold = () => {
    const x: Track = [[140, 0], [620, slot], [1080, slot], [1480, 0]];
    const scale: Track = [[140, SPLASH], [620, small], [1080, small], [1480, LOGO], [1600, LOGO], [1680, LOGO * 1.07], [1800, LOGO]];
    const edge: Track = [[140, FOOT * SPLASH], [620, slot + FOOT * small], [1080, slot + FOOT * small], [1480, FOOT * LOGO]];
    const hidden = -(WORD + GAP + 40) * k;
    const plate = (side: number): Track => [[1380, side * PLATE_IN], [1640, 0]];
    return {
      x, scale, edge, plate,
      word: [[140, hidden], [620, 0], [1080, 0], [1480, hidden]] as Track,
      bar: [[1340, 0.44], [1600, 1]] as Track,
      barX: [[0, 0], [1, 0]] as Track,
      barOpacity: [[0, 1], [1, 1]] as Track,
      plateOpacity: [[1380, 0], [1480, 1]] as Track,
      letter: null,
    };
  };
  const sweep = () => {
    const x: Track = [[140, 0], [560, slot], [1700, slot], [2060, 0]];
    const scale: Track = [[140, SPLASH], [560, small], [1700, small], [2060, LOGO]];
    // La barre part de derrière le bord droit et file jusqu'au A ; chaque lettre s'efface à son passage.
    const far = width / 2 - slot + 200 * small;
    const path: Track = [[1180, far], [1700, 0]];
    const travel = path.map(([ms, v]) => [ms, v / small]) as Track;
    return {
      x, scale, plate: () => travel,
      edge: [[0, -width], [1, -width]] as Track,
      word: [[0, 0], [1, 0]] as Track,
      bar: [[0, 1], [1, 1]] as Track,
      barX: travel,
      barOpacity: [[1100, 0], [1101, 1]] as Track,
      plateOpacity: [[1100, 0], [1101, 1]] as Track,
      letter: (i: number) => {
        const from = 180 + i * 55;
        const hit = moment(path, letterLeft(i) + (LETTERS[i].w * k) / 2 - slot + 186 * small);
        return {
          x: [[from, width / 2 - letterLeft(i) + 20], [from + 420, 0], [hit - 40, 0], [hit + 80, -26]] as Track,
          opacity: [[hit - 40, 1], [hit + 50, 0]] as Track,
        };
      },
    };
  };
  const m = OPENING === 'unfold' ? unfold() : sweep();

  const piece = (d: React.ReactNode) => <Svg width={BOX} height={BOX} viewBox="0 4 512 512">{d}</Svg>;
  // Dessiné à sa plus grande taille puis réduit, pour rester net. Les déplacements internes suivent l'échelle du logo.
  const inBox = (track: Track) => move(track.map(([ms, v]) => [ms, v * LOGO]) as Track);

  return (
    <Animated.View
      onLayout={start}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, { backgroundColor: dark.bg, opacity: out.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setPlayed(true)}>
        <Animated.View style={[styles.center, { transform: [{ scale: out.interpolate({ inputRange: [0, 1], outputRange: [1, 1.3] }) }] }]}>
          <Animated.View style={[styles.window, { top: -TALL * k, width: width * 2, height: TALL * k * 2, transform: [{ translateX: move(m.edge) }] }]}>
            {/* Le bord de la fenêtre avance avec le A : on retire ce décalage pour que les lettres gardent leur place. */}
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: Animated.multiply(move(m.edge), -1) }] }]}>
              <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: move(m.word) }] }]}>
                {LETTERS.map((l, i) => {
                  const own = m.letter?.(i);
                  return (
                    <Animated.View
                      key={l.x}
                      style={[
                        { position: 'absolute', left: letterLeft(i), top: TALL * k + baseline + TOP * k },
                        own && { opacity: move(own.opacity), transform: [{ translateX: move(own.x) }] },
                      ]}>
                      <Svg width={l.w * k} height={TALL * k} viewBox={`${l.x} ${TOP} ${l.w} ${TALL}`}>
                        <Path d={l.d} fill={dark.text} />
                      </Svg>
                    </Animated.View>
                  );
                })}
              </Animated.View>
            </Animated.View>
          </Animated.View>
          <Animated.View
            style={[styles.logo, { transform: [{ translateX: move(m.x) }, { scale: move(m.scale.map(([ms, v]) => [ms, v / LOGO]) as Track) }] }]}>
            <Animated.View style={[styles.piece, { opacity: move(m.barOpacity), transform: [{ translateX: inBox(m.barX) }, { scaleX: move(m.bar) }] }]}>
              {piece(<Path d="M96 300H416" stroke={dark.accent} strokeWidth={38} />)}
            </Animated.View>
            {[-1, 1].map((side) => (
              <Animated.View key={side} style={[styles.piece, { opacity: move(m.plateOpacity), transform: [{ translateX: inBox(m.plate(side)) }] }]}>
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
