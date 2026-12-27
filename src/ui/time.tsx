import { View } from 'react-native';

import { tr } from '@/i18n';
import { shiftTime, timeLabel } from '@/lib/schedule';
import type { TimeOfDay } from '@/lib/types';

import { Chip, IconButton, Row, Txt } from './kit';

const QUICK: TimeOfDay[] = [{ hour: 7, minute: 0 }, { hour: 12, minute: 30 }, { hour: 18, minute: 0 }, { hour: 20, minute: 0 }];

/** Heure réglable au quart d'heure, avec quelques heures courantes en un geste. */
export function TimePicker({ value, onChange }: { value: TimeOfDay; onChange: (t: TimeOfDay) => void }) {
  return (
    <View style={{ gap: 10 }}>
      <Row style={{ justifyContent: 'center', gap: 20 }}>
        <IconButton icon="down" size={30} label={tr('Quinze minutes plus tôt')} onPress={() => onChange(shiftTime(value, -15))} />
        <Txt v="title" accessibilityLiveRegion="polite" style={{ minWidth: 110, textAlign: 'center' }}>{timeLabel(value)}</Txt>
        <IconButton icon="up" size={30} label={tr('Quinze minutes plus tard')} onPress={() => onChange(shiftTime(value, 15))} />
      </Row>
      <Row style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
        {QUICK.map((t) => (
          <Chip key={timeLabel(t)} label={timeLabel(t)} on={t.hour === value.hour && t.minute === value.minute} onPress={() => onChange(t)} />
        ))}
      </Row>
    </View>
  );
}
