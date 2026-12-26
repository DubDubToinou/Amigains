import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Txt } from './kit';
import { useColors } from './theme';

export type Bar = { key: string; value: number; label: string; detail: string };

/**
 * Barres d'une seule série. Toucher une barre affiche sa valeur ; la dernière est choisie au départ.
 * `dots` place des points au lieu de barres, pour une mesure dont l'échelle ne part pas de zéro.
 */
export function Bars({ data, title, dots }: { data: Bar[]; title: string; dots?: boolean }) {
  const c = useColors();
  const [picked, setPicked] = useState<string | null>(null);
  const current = data.find((d) => d.key === picked) ?? data[data.length - 1];
  const max = Math.max(...data.map((d) => d.value), 1);
  if (!current) return null;
  return (
    <View style={{ gap: 10 }}>
      <View>
        <Txt v="heading">{title}</Txt>
        <Txt v="small" c="muted">{current.detail}</Txt>
      </View>
      <View style={{ flexDirection: 'row', height: 120, borderBottomWidth: 1, borderColor: c.line }}>
        {data.map((d) => (
          <Pressable
            key={d.key} accessibilityRole="button" accessibilityLabel={d.detail} onPress={() => setPicked(d.key)}
            style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
            <View
              style={dots ? {
                width: 12, height: 12, borderRadius: 6, marginBottom: (d.value / max) * 96,
                backgroundColor: c.accent, opacity: d.key === current.key ? 1 : 0.45,
              } : {
                width: '60%', maxWidth: 22, height: d.value ? Math.max(4, (d.value / max) * 112) : 0,
                borderTopLeftRadius: 4, borderTopRightRadius: 4,
                backgroundColor: c.accent, opacity: d.key === current.key ? 1 : 0.45,
              }}
            />
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Txt v="small" c="muted">{data[0].label}</Txt>
        {data.length > 1 ? <Txt v="small" c="muted">{data[data.length - 1].label}</Txt> : null}
      </View>
    </View>
  );
}
