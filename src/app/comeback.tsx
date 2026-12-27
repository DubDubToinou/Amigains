import { router } from 'expo-router';

import { exerciseName } from '@/data/catalog';
import { dayKey, dayLabel, daysBetween, kg, plural } from '@/lib/format';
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
  if (!last) return <Page><Empty title="Tout commence ici" text="Lance ta première séance depuis l’accueil." /></Page>;
  const gap = daysBetween(dayKey(last.startedAt), dayKey(now));
  const ids = [...new Set((workouts.find((w) => w.exercises.length) ?? last).exercises.map((e) => e.exerciseId))].slice(0, 3);
  const goal = goals.find((g) => g.deadline);
  const path = goal && goalPath(goal, workouts, weights, pauses, now);
  const next = path?.steps.find((s) => !s.done && s.date);

  return (
    <Page>
      <Txt v="title">Content de te revoir</Txt>
      <Txt c="muted">{plural(gap, 'jour')} sans séance, ça arrive à tout le monde.</Txt>
      <GlossCard>
        <Txt v="heading" c="onGloss">Ta séance de retour</Txt>
        <Txt c="onGlossMuted">Plus courte et un peu plus légère, pour repartir sans te cramer.</Txt>
        <Row>
          <Figure gloss value={String(ids.length)} label={ids.length > 1 ? 'exercices' : 'exercice'} />
          <Figure gloss value="3" label="séries chacun" />
          <Figure gloss value="90 %" label="de tes charges" />
        </Row>
      </GlossCard>
      <Card>
        {ids.map((id) => {
          const best = bestOf([last], id).kg;
          return <ListRow key={id} title={exerciseName(id)} subtitle={best ? `3 séries, autour de ${kg(roundKg(best * 0.9))}` : '3 séries'} />;
        })}
      </Card>
      <Card>
        <Row>
          <Disc icon="coin" bg={c.goldFill} fg={c.onGold} />
          <Txt v="strong" style={{ flex: 1 }}>Bonus de retour : {REWARDS.coins.comeback} jetons</Txt>
        </Row>
        <Txt c="muted">Il vaut plus que la prime d’une séance normale. Le plus dur, c’est de revenir.</Txt>
      </Card>
      {goal && next?.date ? (
        <Info icon="swap" title="Ton objectif suit" text={`Prochaine étape : ${goalText(goal).value(next.value)}, le ${dayLabel(next.date)}. Rien n’est perdu.`} />
      ) : null}
      <Button label="Je reprends maintenant" icon="play" onPress={() => begin(startComeback)} />
      <Button kind="plain" label="Pas aujourd’hui" onPress={() => router.back()} />
    </Page>
  );
}
