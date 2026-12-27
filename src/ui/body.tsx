import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { ZONES, type Zone } from '@/data/catalog';
import { tr } from '@/i18n';

import { Txt } from './kit';
import { heatColor, useColors } from './theme';

/** Moitié gauche de chaque zone, dessinée dans un cadre 120 × 260 ; la moitié droite est son miroir. */
const FRONT: Partial<Record<Zone, string[]>> = {
  cou: ['M60 38 L52 38 L51 48 L60 51 Z'],
  epaules: ['M49 49 C38 50 29 54 27 66 C27 71 29 74 32 75 C35 67 40 60 49 56 Z'],
  pectoraux: ['M59 54 L49 57 C41 61 36 67 35 75 C39 85 51 87 59 82 Z'],
  bras: ['M31 77 C25 79 22 92 22 105 C25 110 31 110 33 105 C36 95 36 85 34 78 Z'],
  'avant-bras': ['M21 109 C17 118 14 130 14 141 L21 143 C27 133 31 122 32 111 C28 114 24 113 21 109 Z'],
  abdos: ['M59 86 C51 90 43 89 38 84 C38 98 40 112 40 124 L59 137 Z'],
  cuisses: ['M39 128 C34 145 34 168 39 188 L53 188 C57 172 59 156 59 141 Z'],
  mollets: ['M39 195 C35 207 37 224 42 240 L50 240 C54 224 55 208 53 195 Z'],
};
const BACK: Partial<Record<Zone, string[]>> = {
  cou: ['M60 38 L52 38 L51 47 L60 47 Z'],
  epaules: FRONT.epaules!,
  dos: ['M60 50 L51 51 C46 57 39 61 36 73 C36 88 41 105 43 120 L60 124 Z'],
  bras: FRONT.bras!,
  'avant-bras': FRONT['avant-bras']!,
  cuisses: [
    'M59 128 L42 124 C35 134 35 146 39 152 C46 156 55 155 59 150 Z',
    'M39 156 C36 168 37 180 39 189 L53 189 C57 178 58 166 58 155 C51 159 45 159 39 156 Z',
  ],
  mollets: FRONT.mollets!,
};

function Figure({ shapes, color, onPress, label }: {
  shapes: Partial<Record<Zone, string[]>>; color: (z: Zone) => string; onPress: (z: Zone) => void; label: string;
}) {
  const c = useColors();
  const body = c.line;
  const half = (z: Zone, d: string, key: string, mirror: boolean) => (
    <Path
      key={key} d={d} fill={color(z)} stroke={c.surface} strokeWidth={1.2} onPress={() => onPress(z)}
      transform={mirror ? 'translate(120 0) scale(-1 1)' : undefined}
    />
  );
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Svg viewBox="0 0 120 260" style={{ width: '100%', aspectRatio: 120 / 260, maxWidth: 170 }}>
        <Ellipse cx={60} cy={22} rx={12} ry={15} fill={body} />
        {[14.5, 105.5].map((x) => <Circle key={x} cx={x + (x < 60 ? 1 : -1)} cy={150} r={6} fill={body} />)}
        {[37, 67].map((x) => <Rect key={x} x={x} y={243} width={16} height={9} rx={4} fill={body} />)}
        {(Object.entries(shapes) as [Zone, string[]][]).map(([z, list]) => (
          <G key={z}>
            {list.flatMap((d, i) => [half(z, d, `g${i}`, false), half(z, d, `d${i}`, true)])}
          </G>
        ))}
      </Svg>
      <Txt v="small" c="muted">{label}</Txt>
    </View>
  );
}

/** Silhouette seule : contour pour cadrer une photo, ou zones colorées en miniature. */
export function Silhouette({ back, width, color, outline }: { back?: boolean; width: number; color: (z: Zone) => string; outline?: string }) {
  const shapes = back ? BACK : FRONT;
  const line = outline ? { stroke: outline, strokeWidth: 1.5, strokeDasharray: '5 4' } : {};
  return (
    <Svg viewBox="0 0 120 260" width={width} height={(width * 260) / 120}>
      <Ellipse cx={60} cy={22} rx={12} ry={15} fill={outline ? 'none' : color('cou')} {...line} />
      {(Object.entries(shapes) as [Zone, string[]][]).flatMap(([z, list]) =>
        list.flatMap((d, i) =>
          [undefined, 'translate(120 0) scale(-1 1)'].map((transform, k) => (
            <Path key={`${z}${i}${k}`} d={d} fill={outline ? 'none' : color(z)} transform={transform} {...line} />
          )),
        ),
      )}
    </Svg>
  );
}

/** Silhouette de face et de dos. Plus une zone est travaillée, plus elle ressort. */
export function BodyMap({ sets, onPress }: { sets: Partial<Record<Zone, number>>; onPress: (z: Zone) => void }) {
  const c = useColors();
  const max = Math.max(1, ...Object.entries(sets).filter(([z]) => z !== 'cardio').map(([, n]) => n));
  const color = (z: Zone) => heatColor(c, (sets[z] ?? 0) / max);
  const summary = (Object.keys(sets) as Zone[]).map((z) => `${ZONES[z]} ${sets[z]}`).join(', ');
  return (
    <View style={{ gap: 12 }}>
      <View accessibilityLabel={tr('Séries par zone : {0}', summary || tr('aucune'))} style={{ flexDirection: 'row', gap: 8 }}>
        <Figure shapes={FRONT} color={color} onPress={onPress} label={tr('Face')} />
        <Figure shapes={BACK} color={color} onPress={onPress} label={tr('Dos')} />
      </View>
      <Scale low={tr('Pas travaillé')} high={tr('Le plus travaillé')} />
    </View>
  );
}

export function Scale({ low, high }: { low: string; high: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
      <Txt v="small" c="muted">{low}</Txt>
      {[c.heat0, c.heat1, c.heat2, c.heat3, c.heat4].map((x) => (
        <View key={x} style={{ width: 16, height: 10, borderRadius: 3, backgroundColor: x }} />
      ))}
      <Txt v="small" c="muted">{high}</Txt>
    </View>
  );
}
