import { router } from 'expo-router';

import { exerciseName } from '@/data/catalog';
import { tr } from '@/i18n';
import { percent, dayKey, dayLabel, daysBetween, kg, plural } from '@/lib/format';
import { REWARDS } from '@/lib/game';
import { goalPath } from '@/lib/path';
import { bestOf, roundKg } from '@/lib/workout';
import { startComeback, useStore } from '@/store/store';
import { begin } from '@/ui/begin';
import { Disc, Figure, Info } from '@/ui/blocks';
import { useNow } from '@/ui/hooks';
import { Button, Card, Empty, GlossCard, ListRow, Page, Row, Txt } from '@/ui/kit';
import { goalText } from '@/ui/labels';
import { useColors } from '@/ui/theme';

export default function Comeback() {
  const c = useColors();
  const now = useNow(60000);
  const workouts = useStore((s) => s.workouts);
  const goals = useStore((s) => s.goals);
  const weights = useStore((s) => s.weights);
  const pauses = useStore((s) => s.pauses);
  const last = workouts[0];
  if (!last) return <Page><Empty title={tr('Tout commence ici')} text={tr('Lance ta première séance depuis l’accueil.')} /></Page>;
  const gap = daysBetween(dayKey(last.startedAt), dayKey(now));
  const ids = [...new Set((workouts.find((w) => w.exercises.length) ?? last).exercises.map((e) => e.exerciseId))].slice(0, 3);
  const goal = goals.find((g) => g.deadline);
  const path = goal && goalPath(goal, workouts, weights, pauses, now);
  const next = path?.steps.find((s) => !s.done && s.date);

  return (
    <Page>
      <Txt v="title">{tr('Content de te revoir')}</Txt>
      <Txt c="muted">{tr('{0} sans séance, ça arrive à tout le monde.', plural(gap, 'jour'))}</Txt>
      <GlossCard>
        <Txt v="heading" c="onGloss">{tr('Ta séance de retour')}</Txt>
        <Txt c="onGlossMuted">{tr('Plus courte et un peu plus légère, pour repartir sans te cramer.')}</Txt>
        <Row>
          <Figure gloss value={String(ids.length)} label={ids.length > 1 ? tr('exercices') : tr('exercice')} />
          <Figure gloss value="3" label={tr('séries chacun')} />
          <Figure gloss value={percent(90)} label={tr('de tes charges')} />
        </Row>
      </GlossCard>
      <Card>
        {ids.map((id) => {
          const best = bestOf([last], id).kg;
          return <ListRow key={id} title={exerciseName(id)} subtitle={best ? tr('3 séries, autour de {0}', kg(roundKg(best * 0.9))) : tr('3 séries')} />;
        })}
      </Card>
      <Card>
        <Row>
          <Disc icon="coin" bg={c.goldFill} fg={c.onGold} />
          <Txt v="strong" style={{ flex: 1 }}>{tr('Bonus de retour : {0} jetons', REWARDS.coins.comeback)}</Txt>
        </Row>
        <Txt c="muted">{tr('Il vaut plus que la prime d’une séance normale. Le plus dur, c’est de revenir.')}</Txt>
      </Card>
      {goal && next?.date ? (
        <Info icon="swap" title={tr('Ton objectif suit')} text={tr('Prochaine étape : {0}, le {1}. Rien n’est perdu.', goalText(goal).value(next.value), dayLabel(next.date))} />
      ) : null}
      <Button label={tr('Je reprends maintenant')} icon="play" onPress={() => begin(startComeback)} />
      <Button kind="plain" label={tr('Pas aujourd’hui')} onPress={() => router.back()} />
    </Page>
  );
}
