import { View } from 'react-native';

import { num } from '@/lib/format';
import { PLATES, platesPerSide } from '@/lib/plates';

import { Txt } from './kit';
import { useColors } from './theme';

const HEIGHT: Record<string, number> = { '25': 44, '20': 44, '15': 38, '10': 32, '5': 26, '2.5': 21, '1.25': 17 };
const colorOf = (kg: number) => PLATES.find((p) => p.kg === kg)?.color ?? '#9AA3AD';

/** Un côté de la barre, disque le plus lourd contre le manchon. */
export function BarLoad({ totalKg, barKg }: { totalKg: number; barKg: number }) {
  const c = useColors();
  const { plates, missing } = platesPerSide(totalKg, barKg);
  if (!plates.length) return null;
  const text = plates.map(num).join(' + ');
  return (
    <View
      accessible accessibilityLabel={`Par côté : ${text} kilos`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 44 }}>
        <View style={{ width: 16, height: 6, backgroundColor: c.bar }} />
        <View style={{ width: 4, height: 16, backgroundColor: c.bar, marginRight: 2 }} />
        {plates.map((p, i) => (
          <View
            key={i}
            style={{
              width: p >= 10 ? 9 : 6, height: HEIGHT[String(p)], borderRadius: 2, marginRight: 2,
              backgroundColor: colorOf(p), borderWidth: 1, borderColor: 'rgba(128,128,128,0.45)',
            }}
          />
        ))}
        <View style={{ width: 14, height: 9, backgroundColor: c.bar }} />
      </View>
      <Txt v="small" c="muted" style={{ flexShrink: 1 }}>
        {text} kg par côté{missing ? ` (il manque ${num(missing)} kg)` : ''}
      </Txt>
    </View>
  );
}

const WEEK_COLORS = ['#C8202F', '#1F5FBF', '#F2B705', '#2B8A4B'];

/** La semaine est une barre à charger : une séance terminée ajoute un disque. */
export function WeekBar({ done, target }: { done: number; target: number }) {
  const c = useColors();
  const slots = Math.max(done, target);
  return (
    <View
      accessible accessibilityLabel={`${done} séances sur ${target} cette semaine`}
      style={{ flexDirection: 'row', alignItems: 'center', height: 76 }}>
      <View style={{ width: 18, height: 10, backgroundColor: c.bar, borderRadius: 2 }} />
      <View style={{ width: 7, height: 28, backgroundColor: c.bar, borderRadius: 2, marginRight: 4 }} />
      {Array.from({ length: slots }, (_, i) => (
        <View
          key={i}
          style={[
            { width: 20, height: 74, borderRadius: 5, marginRight: 4 },
            i < done
              ? { backgroundColor: WEEK_COLORS[i % 4] }
              : { borderWidth: 2, borderStyle: 'dashed', borderColor: c.bar },
          ]}
        />
      ))}
      <View style={{ flex: 1, height: 14, backgroundColor: c.bar, borderRadius: 3 }} />
    </View>
  );
}
