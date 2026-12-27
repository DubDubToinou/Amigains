import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { exerciseName, ZONES, type Zone } from '@/data/catalog';
import { dateLabel, plural, volumeLabel } from '@/lib/format';
import { byMuscle, byZone, split, topExercises, weeklySets, type Period } from '@/lib/stats';
import { allowedPeriod, usePremium } from '@/lib/premium';
import { useStore } from '@/store/store';
import { Bars } from '@/ui/charts';
import { bestLabel } from '@/ui/labels';
import { useNow } from '@/ui/hooks';
import { Card, Empty, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { PeriodPicker } from '@/ui/premium';

const capital = (s: string) => s[0].toUpperCase() + s.slice(1);

export default function ZoneScreen() {
  const { id, period: asked = 'month' } = useLocalSearchParams<{ id: Zone; period?: Period }>();
  const { locked } = usePremium();
  const period = allowedPeriod(asked, locked);
  const now = useNow(60000);
  const workouts = useStore((s) => s.workouts);
  if (!(id in ZONES)) return <Page><Empty title="Zone inconnue" text="Reviens à l’onglet Stats pour en choisir une." /></Page>;

  const { current } = split(workouts, period, now);
  const stat = byZone(current).find((z) => z.zone === id);
  const muscles = byMuscle(current, id);
  const exercises = topExercises(current, id);
  const weeks = weeklySets(workouts, id, 8, now);

  return (
    <Page>
      <Stack.Screen options={{ title: ZONES[id] }} />
      <PeriodPicker value={period} onChange={(v) => router.setParams({ period: v })} />
      {stat ? (
        <>
          <Card>
            <Txt v="title">{plural(stat.sets, 'série')}</Txt>
            <Txt c="muted">
              {Math.round(stat.share * 100)} % de ton travail{stat.volume ? `, ${volumeLabel(stat.volume)} soulevés` : ''}. Dernière fois : {dateLabel(stat.lastAt).replace(/\.$/, '')}.
            </Txt>
          </Card>
          {muscles.length > 1 ? (
            <Card>
              <Txt v="heading">Muscles ciblés</Txt>
              {muscles.map((m) => (
                <View key={m.muscle} style={{ gap: 6 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt>{capital(m.muscle)}</Txt>
                    <Txt v="small" c="muted">{plural(m.sets, 'série')}</Txt>
                  </Row>
                  <Meter ratio={m.sets / muscles[0].sets} label={m.muscle} />
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : (
        <Empty title="Aucune série sur cette période" text="Choisis une période plus longue, ou ajoute un exercice de cette zone à ta prochaine séance." />
      )}
      <Card>
        <Bars
          title="Séries par semaine"
          data={weeks.map((w) => ({
            key: String(w.start), value: w.sets, label: dateLabel(w.start).slice(5),
            detail: `Semaine du ${dateLabel(w.start).slice(5)} : ${plural(w.sets, 'série')}`,
          }))}
        />
      </Card>
      {exercises.length ? (
        <Card>
          <Txt v="heading">Exercices</Txt>
          {exercises.map((e) => (
            <ListRow
              key={e.exerciseId} title={exerciseName(e.exerciseId)} subtitle={`${plural(e.sets, 'série')}, meilleure : ${bestLabel(e.best)}`}
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })}
            />
          ))}
        </Card>
      ) : null}
      <Txt v="small" c="muted">Chaque série compte pour la zone du muscle principal de l’exercice. Les étirements ne comptent pas.</Txt>
    </Page>
  );
}
