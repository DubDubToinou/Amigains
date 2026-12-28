import { useState, type ReactElement, type ReactNode } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { BRAND_GAP, MARK_WIDTH, NAME_WIDTH, nameFits } from '@/lib/brand-fit';

import { A_IN_NAME, MIGAINS, START, TALL, TOP, WORD } from './brand-shapes';
import { Row } from './kit';
import { useColors } from './theme';

/** Cadre du A haltère dans assets/images/logo.svg. */
const A = { left: 70, top: 88, width: 372, height: 344 };
const GAP = 16;
const A_WIDTH = A.width * A_IN_NAME;
const TOTAL = A_WIDTH + GAP + WORD;
/** Vide ajouté au-dessus du nom, pour centrer ses capitales sans compter la queue du « g ». */
const ABOVE = 44;
/** Largeur d'un IconButton. */
const ACTION = 40;

function Mark({ color }: { color: string }) {
  return (
    <>
      <Path d="M146 398 256 122 366 398" fill="none" stroke={color} strokeWidth={68} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M96 300H416" stroke={color} strokeWidth={38} />
      <Rect x={70} y={232} width={46} height={136} rx={18} fill={color} />
      <Rect x={396} y={232} width={46} height={136} rx={18} fill={color} />
    </>
  );
}

/** Le nom, dont la première lettre est le A du logo, ou le A seul. */
export function Brand({ full }: { full: boolean }) {
  const c = useColors();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Amigains">
      {full ? (
        <Svg width={NAME_WIDTH} height={(NAME_WIDTH * (TALL + ABOVE)) / TOTAL} viewBox={`0 ${TOP - ABOVE} ${TOTAL} ${TALL + ABOVE}`}>
          <G transform={`translate(${-A.left * A_IN_NAME} ${-(A.top + A.height) * A_IN_NAME}) scale(${A_IN_NAME})`}><Mark color={c.accent} /></G>
          <G transform={`translate(${A_WIDTH + GAP - START} 0)`}><Path d={MIGAINS} fill={c.text} /></G>
        </Svg>
      ) : (
        <Svg width={MARK_WIDTH} height={(MARK_WIDTH * A.height) / A.width} viewBox={`${A.left} ${A.top} ${A.width} ${A.height}`}>
          <Mark color={c.accent} />
        </Svg>
      )}
    </View>
  );
}

/** En-tête des onglets : la marque à gauche, les boutons de l'écran à droite. Elle prend la place qu'ils laissent. */
export function BrandBar({ children }: { children?: ReactNode }) {
  const [room, setRoom] = useState<number | null>(null);
  return (
    <Row style={{ minHeight: 44 }}>
      <View style={{ flex: 1, minWidth: MARK_WIDTH }} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
        {room === null ? null : <Brand full={room >= NAME_WIDTH} />}
      </View>
      {children}
    </Row>
  );
}

function HeaderBrand({ title, action }: { title: string; action: boolean }) {
  const { width, fontScale } = useWindowDimensions();
  return <Brand full={nameFits({ width, title, fontScale, action: action ? ACTION : 0, centered: Platform.OS === 'ios' })} />;
}

/** Options d'un écran à en-tête : son titre, puis à droite la marque et le bouton éventuel de l'écran. */
export function branded(title: string, action?: ReactElement) {
  const brand = <HeaderBrand title={title} action={!!action} />;
  return {
    title,
    headerRight: () => (
      // Le web colle ce bloc au bord de l'écran ; les téléphones ajoutent leur propre marge.
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: BRAND_GAP, marginRight: Platform.OS === 'web' ? (action ? 8 : 16) : 0 }}>
        {brand}{action}
      </View>
    ),
    // iOS 26 pose une bulle de verre derrière les boutons de l'en-tête : la marque n'est pas un bouton, elle n'en a pas.
    ...(Platform.OS === 'ios' && {
      unstable_headerRightItems: () => [
        { type: 'custom' as const, element: brand, hidesSharedBackground: true },
        ...(action ? [{ type: 'custom' as const, element: action }] : []),
      ],
    }),
  };
}
