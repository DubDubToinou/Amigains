import { router } from 'expo-router';
import { FlatList } from 'react-native';

import { savedName, tr } from '@/i18n';
import { dateLabel, duration, plural, volumeLabel } from '@/lib/format';
import { doneSetCount, workoutVolume } from '@/lib/workout';
import { useStore } from '@/store/store';
import { Card, ListRow, Txt } from '@/ui/kit';
import { MAX_WIDTH, useColors } from '@/ui/theme';

export default function History() {
  const c = useColors();
  const workouts = useStore((s) => s.workouts);
  return (
    <FlatList
      style={{ backgroundColor: c.bg }} data={workouts} keyExtractor={(w) => w.id}
      contentContainerStyle={{ padding: 16, gap: 10, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
      ListEmptyComponent={<Txt c="muted">{tr('Tes séances terminées apparaîtront ici.')}</Txt>}
      renderItem={({ item: w }) => {
        const v = workoutVolume(w);
        return (
          <Card style={{ paddingVertical: 8 }}>
            <ListRow
              title={savedName(w.title)}
              subtitle={`${dateLabel(w.startedAt)}, ${duration(w.endedAt - w.startedAt)}, ${plural(doneSetCount(w), 'série')}${v ? `, ${volumeLabel(v)}` : ''}`}
              onPress={() => router.push({ pathname: '/workout/[id]', params: { id: w.id } })}
            />
          </Card>
        );
      }}
    />
  );
}
