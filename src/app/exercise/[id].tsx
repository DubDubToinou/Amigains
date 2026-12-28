import { Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { EQUIPMENTS, getExercise, ZONES } from '@/data/catalog';
import { tr } from '@/i18n';
import { clock, dateLabel, kg, plural } from '@/lib/format';
import { barMode } from '@/lib/plates';
import { bestOf, exerciseHistory } from '@/lib/workout';
import { toggleFavorite, useStore } from '@/store/store';
import { branded } from '@/ui/brand';
import { Bars } from '@/ui/charts';
import { ExerciseVisual } from '@/ui/exercise-visual';
import { Button, Card, Empty, IconButton, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const Fact = ({ label, value }: { label: string; value: string }) => (
  <View style={{ flexBasis: '45%', flexGrow: 1 }}>
    <Txt v="small" c="muted">{label}</Txt>
    <Txt v="strong">{value}</Txt>
  </View>
);

export default function ExerciseScreen() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const e = getExercise(id);
  const workouts = useStore((s) => s.workouts);
  const fav = useStore((s) => s.favorites.includes(id));
  const platesOnly = useStore((s) => barMode(e?.equipment, s.settings.barKg)) === 'disques';
  if (!e) return <Page><Empty title={tr('Exercice introuvable')} text={tr('Il n’existe pas dans le catalogue.')} /></Page>;

  const best = bestOf(workouts, id);
  const history = exerciseHistory(workouts, id).slice(-12);
  const measure = best.kg ? 'kg' : best.seconds ? 'seconds' : 'reps';
  const show = (n: number) => (measure === 'kg' ? kg(n) : measure === 'seconds' ? clock(n) : plural(n, 'répétition'));

  return (
    <Page>
      <Stack.Screen
        options={branded(
          tr('Exercice'),
          <IconButton
            icon={fav ? 'starOn' : 'star'} color={fav ? c.gold : c.muted}
            label={fav ? tr('Retirer des favoris') : tr('Ajouter aux favoris')} onPress={() => toggleFavorite(id)}
          />,
        )}
      />
      <Txt v="title">{e.name}</Txt>
      <ExerciseVisual exercise={e} />
      <Card>
        <Row style={{ flexWrap: 'wrap', alignItems: 'flex-start', rowGap: 12 }}>
          <Fact label={tr('Muscle principal')} value={tr(e.muscle).replace(/^./, (x) => x.toUpperCase())} />
          <Fact label={tr('Matériel')} value={EQUIPMENTS[e.equipment]} />
          <Fact label={tr('Zone')} value={ZONES[e.zone]} />
          {e.secondary.length ? <Fact label={tr('Travaille aussi')} value={e.secondary.map((m) => tr(m)).join(', ')} /> : null}
        </Row>
      </Card>
      <Card>
        <Txt v="heading">{tr('Comment faire')}</Txt>
        {e.steps.map((step, i) => (
          <Row key={i} style={{ alignItems: 'flex-start' }}>
            <Txt v="heading" c="accent" style={{ width: 22 }}>{i + 1}</Txt>
            <Txt style={{ flex: 1 }}>{step}</Txt>
          </Row>
        ))}
        <Button
          kind="plain" icon="video" label={tr('Chercher une démonstration sur YouTube')}
          onPress={() =>
            WebBrowser.openBrowserAsync(
              `https://www.youtube.com/results?search_query=${encodeURIComponent(`${e.en} exercise form`)}`,
            )
          }
        />
      </Card>
      {history.length ? (
        <Card>
          <Row style={{ flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <Fact label={tr('Ton record')} value={show(best[measure])} />
            {best.e1rm ? <Fact label={tr('1RM estimé')} value={kg(best.e1rm)} /> : null}
          </Row>
          {platesOnly && measure === 'kg' ? <Txt v="small" c="muted">{tr('Poids des disques, sans la barre.')}</Txt> : null}
          <Bars
            title={tr('Meilleure série par séance')}
            data={history.map((h) => ({
              key: h.workoutId, value: h.best[measure], label: dateLabel(h.at),
              detail: tr('{0} : {1}', dateLabel(h.at), show(h.best[measure])),
            }))}
          />
        </Card>
      ) : (
        <Txt c="muted">{tr('Tes performances apparaîtront ici après ta première série.')}</Txt>
      )}
    </Page>
  );
}
