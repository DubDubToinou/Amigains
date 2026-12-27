import { View } from 'react-native';

import { tr } from '@/i18n';
import { num } from '@/lib/format';
import { PLATES as SKINS, PREMIUM_PLATES } from '@/lib/economy';
import { PLATES, platesPerSide } from '@/lib/plates';
import { usePremium } from '@/lib/premium';
import { useStore } from '@/store/store';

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
      accessible accessibilityLabel={tr('Par côté : {0} kilos', text)}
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
        {tr('{0} kg par côté{1}', text, missing ? tr(' (il manque {0} kg)', num(missing)) : '')}
      </Txt>
    </View>
  );
}

/** La semaine est une barre à charger : une séance terminée ajoute un disque. */
export function WeekBar({ done, target, onGloss, skin }: { done: number; target: number; onGloss?: boolean; skin?: string }) {
  const c = useColors();
  const equipped = useStore((s) => s.settings.plates);
  const { locked } = usePremium();
  // Sans abonnement, la barre retrouve ses disques d'or.
  const own = locked && PREMIUM_PLATES.some((x) => x.id === equipped) ? 'or' : equipped;
  const colors = SKINS[skin ?? own] ?? SKINS.or;
  const bar = onGloss ? c.onGlossMuted : c.bar;
  const slots = Math.max(done, target);
  return (
    <View
      accessible accessibilityLabel={tr('{0} séances sur {1} cette semaine', done, target)}
      style={{ flexDirection: 'row', alignItems: 'center', height: 76 }}>
      <View style={{ width: 18, height: 10, backgroundColor: bar, borderRadius: 2 }} />
      <View style={{ width: 7, height: 28, backgroundColor: bar, borderRadius: 2, marginRight: 4 }} />
      {Array.from({ length: slots }, (_, i) => (
        <View
          key={i}
          style={[
            { width: 20, height: 74, borderRadius: 5, marginRight: 4 },
            i < done
              ? { backgroundColor: colors[i % 3] }
              : { borderWidth: 2, borderStyle: 'dashed', borderColor: bar },
          ]}
        />
      ))}
      <View style={{ flex: 1, height: 14, backgroundColor: bar, borderRadius: 3 }} />
    </View>
  );
}
