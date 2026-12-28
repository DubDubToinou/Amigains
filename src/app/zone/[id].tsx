import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { exerciseName, ZONES, type Zone } from '@/data/catalog';
import { tr } from '@/i18n';
import { dateLabel, plural, shortDate, volumeLabel } from '@/lib/format';
import { byMuscle, byZone, split, topExercises, weeklySets, type Period } from '@/lib/stats';
import { allowedPeriod, usePremium } from '@/lib/premium';
import { useStore } from '@/store/store';
import { branded } from '@/ui/brand';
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
  if (!(id in ZONES)) return <Page><Empty title={tr('Zone inconnue')} text={tr('Reviens à l’onglet Stats pour en choisir une.')} /></Page>;

  const { current } = split(workouts, period, now);
  const stat = byZone(current).find((z) => z.zone === id);
  const muscles = byMuscle(current, id);
  const exercises = topExercises(current, id);
  const weeks = weeklySets(workouts, id, 8, now);

  return (
    <Page>
      <Stack.Screen options={branded(ZONES[id])} />
      <PeriodPicker value={period} onChange={(v) => router.setParams({ period: v })} />
      {stat ? (
        <>
          <Card>
            <Txt v="title">{plural(stat.sets, 'série')}</Txt>
            <Txt c="muted">
              {tr('{0} % de ton travail{1}. Dernière fois : {2}.', Math.round(stat.share * 100), stat.volume ? tr(', {0} soulevés', volumeLabel(stat.volume)) : '', dateLabel(stat.lastAt).replace(/\.$/, ''))}
            </Txt>
          </Card>
          {muscles.length > 1 ? (
            <Card>
              <Txt v="heading">{tr('Muscles ciblés')}</Txt>
              {muscles.map((m) => (
                <View key={m.muscle} style={{ gap: 6 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt>{capital(tr(m.muscle))}</Txt>
                    <Txt v="small" c="muted">{plural(m.sets, 'série')}</Txt>
                  </Row>
                  <Meter ratio={m.sets / muscles[0].sets} label={tr(m.muscle)} />
                </View>
              ))}
            </Card>
          ) : null}
        </>
      ) : (
        <Empty title={tr('Aucune série sur cette période')} text={tr('Choisis une période plus longue, ou ajoute un exercice de cette zone à ta prochaine séance.')} />
      )}
      <Card>
        <Bars
          title={tr('Séries par semaine')}
          data={weeks.map((w) => ({
            key: String(w.start), value: w.sets, label: shortDate(w.start),
            detail: tr('Semaine du {0} : {1}', shortDate(w.start), plural(w.sets, 'série')),
          }))}
        />
      </Card>
      {exercises.length ? (
        <Card>
          <Txt v="heading">{tr('Exercices')}</Txt>
          {exercises.map((e) => (
            <ListRow
              key={e.exerciseId} title={exerciseName(e.exerciseId)} subtitle={tr('{0}, meilleure : {1}', plural(e.sets, 'série'), bestLabel(e.best))}
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })}
            />
          ))}
        </Card>
      ) : null}
      <Txt v="small" c="muted">{tr('Chaque série compte pour la zone du muscle principal de l’exercice. Les étirements ne comptent pas.')}</Txt>
    </Page>
  );
}
