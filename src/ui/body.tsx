import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { BACK, FRONT, OUTLINE } from '@/data/anatomy';
import { ZONES, type Zone } from '@/data/catalog';
import { tr } from '@/i18n';

import { Txt } from './kit';
import { heatColor, useColors } from './theme';

const ZONE_IDS = Object.keys(ZONES) as Zone[];

type Side = 'front' | 'back';
const SIDES = {
  front: { shapes: FRONT, viewBox: '0 0 724 1448' },
  back: { shapes: BACK, viewBox: '724 0 724 1448' },
} as const;
const RATIO = 724 / 1448;

function Figure({ side, color, onPress, label }: { side: Side; color: (z: Zone) => string; onPress: (z: Zone) => void; label: string }) {
  const c = useColors();
  const { shapes, viewBox } = SIDES[side];
  return (
    <View style={{ flex: 1, alignItems: 'center', gap: 4 }}>
      <Svg viewBox={viewBox} style={{ width: '100%', aspectRatio: RATIO, maxWidth: 190 }}>
        <Path d={shapes.corps} fill={c.line} />
        {ZONE_IDS.map((z) => (shapes[z] ? <Path key={z} d={shapes[z]} fill={color(z)} onPress={() => onPress(z)} /> : null))}
      </Svg>
      <Txt v="small" c="muted">{label}</Txt>
    </View>
  );
}

/** Silhouette seule : contour pour cadrer une photo, ou zones colorées en miniature. */
export function Silhouette({ back, width, color, outline }: { back?: boolean; width: number; color: (z: Zone) => string; outline?: string }) {
  const side = back ? 'back' : 'front';
  const { shapes, viewBox } = SIDES[side];
  return (
    <Svg viewBox={viewBox} width={width} height={width / RATIO}>
      {outline ? <Path d={OUTLINE[side]} fill="none" stroke={outline} strokeWidth={6} strokeDasharray="22 16" /> : (
        <>
          <Path d={shapes.corps} fill={color('cou')} />
          {ZONE_IDS.map((z) => (shapes[z] ? <Path key={z} d={shapes[z]} fill={color(z)} /> : null))}
        </>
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
        <Figure side="front" color={color} onPress={onPress} label={tr('Face')} />
        <Figure side="back" color={color} onPress={onPress} label={tr('Dos')} />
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
