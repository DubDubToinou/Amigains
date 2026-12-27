import { Pressable, View } from 'react-native';

import { OBJECTIVES } from '@/data/programs';
import { plural } from '@/lib/format';
import type { Objective } from '@/lib/types';

import { Chip, Row, Txt } from './kit';
import { useColors } from './theme';

export function ObjectivePicker({ value, onChange, without }: { value: Objective; onChange: (o: Objective) => void; without?: Objective }) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
      {(Object.keys(OBJECTIVES) as Objective[]).filter((o) => o !== without).map((o) => (
        <Pressable
          key={o} accessibilityRole="radio" accessibilityState={{ checked: o === value }} onPress={() => onChange(o)}
          style={{
            backgroundColor: c.surface, borderRadius: 12, padding: 14, borderWidth: 2,
            borderColor: o === value ? c.accent : 'transparent',
          }}>
          <Txt v="strong">{OBJECTIVES[o].label}</Txt>
          <Txt v="small" c="muted">{OBJECTIVES[o].hint}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

export function TargetPicker({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <Row style={{ flexWrap: 'wrap' }}>
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <Chip key={n} label={plural(n, 'fois', 'fois')} on={n === value} onPress={() => onChange(n)} />
      ))}
    </Row>
  );
}
