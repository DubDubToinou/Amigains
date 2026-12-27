import { router, useLocalSearchParams } from 'expo-router';

import { dayKey, dayLabel, daysBetween, kg, plural } from '@/lib/format';
import { goalProgress } from '@/lib/goals';
import { goalPath } from '@/lib/path';
import { roundKg, bestOf } from '@/lib/workout';
import { deleteGoal, startSingle, useStore } from '@/store/store';
import { begin } from '@/ui/begin';
import { Figure, Info, Timeline } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import { useNow } from '@/ui/hooks';
import { Button, Empty, GlossCard, Meter, Page, Row, Txt } from '@/ui/kit';
import { goalText } from '@/ui/labels';

export default function GoalScreen() {
  const now = useNow(60000);
  const { id } = useLocalSearchParams<{ id: string }>();
  const goal = useStore((s) => s.goals).find((g) => g.id === id);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const pauses = useStore((s) => s.pauses);
  if (!goal) return <Page><Empty title="Objectif introuvable" text="Il a peut-être été supprimé." /></Page>;

  const t = goalText(goal);
  const r = goalProgress(goal, workouts, weights, now, pauses);
  const path = goalPath(goal, workouts, weights, pauses, now);
  const next = path.steps.find((s) => !s.done);
  const days = path.deadline ? daysBetween(dayKey(now), path.deadline) : null;
  const moved = path.deadline && goal.deadline && path.deadline > goal.deadline;

  // Séance conseillée : 4 × 6 à environ 78 % de la charge maximale estimée.
  const max = goal.type === 'lift' ? bestOf(workouts, goal.exerciseId).e1rm : 0;
  const load = max ? roundKg(max * 0.78) : null;

  const gap = Math.abs(path.shift);
  const news =
    r.reached || !next?.date ? null
    : r.late ? { title: 'Échéance passée', text: 'Le chemin s’arrête là. Crée un nouvel objectif avec une date plus lointaine : tes progrès restent acquis.' }
    : path.likely ? {
        title: 'Chemin recalculé',
        text: `L’étape ${t.value(next.value)} est au ${dayLabel(next.date)}. À ton rythme actuel, tu arriverais plutôt vers le ${dayLabel(path.likely)}. C’est une estimation, une séance de plus par semaine la rapproche.`,
      }
    : gap >= 3 ? {
        title: 'Chemin recalculé',
        text: `L’étape ${t.value(next.value)} ${path.shift > 0 ? 'passe' : 'avance'} au ${dayLabel(next.date)}, ${plural(gap, 'jour')} ${path.shift > 0 ? 'plus tard' : 'plus tôt'} que prévu. La date finale tient toujours.`,
      }
    : { title: 'Tu es dans les temps', text: `Prochaine étape : ${t.value(next.value)}, le ${dayLabel(next.date)}.` };

  return (
    <Page>
      <Txt v="title">{t.title}</Txt>
      <GlossCard>
        <Row style={{ alignItems: 'flex-start' }}>
          <Figure gloss value={t.value(r.current)} label="aujourd’hui" />
          <Figure gloss value={t.value(goal.target)} label="objectif" />
          {days !== null && days > 0 && !r.reached ? (
            <Figure gloss value={days >= 14 ? `${Math.round(days / 7)} sem.` : plural(days, 'jour')} label="devant toi" />
          ) : null}
        </Row>
        <Meter ratio={r.ratio} color="#FFFFFF" label={t.title} />
        <Txt c="onGlossMuted">
          {r.reached ? 'Objectif atteint. Bravo.'
            : 'start' in goal && goal.start ? `Tu es parti de ${t.value(goal.start)}. ${Math.round(r.ratio * 100)} % du chemin est fait.`
            : `${Math.round(r.ratio * 100)} % du chemin est fait.`}
        </Txt>
      </GlossCard>

      {news ? <Info icon="swap" title={news.title} text={news.text} /> : null}
      {moved ? (
        <Info icon="pause" title="Ta pause est comptée" text={`L’échéance est passée du ${dayLabel(goal.deadline!)} au ${dayLabel(path.deadline!)}.`} />
      ) : null}

      <Timeline
        items={path.steps.map((s, i) => ({
          key: String(s.value), title: t.value(s.value),
          text: s.done ? (s.date ? `Passé le ${dayLabel(s.date)}` : 'Passé') : s.date ? `Le ${dayLabel(s.date)}` : 'À ton rythme',
          state: s.done ? 'done' as const : i === path.steps.length - 1 ? 'final' as const : s === next ? 'now' as const : 'next' as const,
        }))}
      />

      {goal.type === 'lift' && load && !r.reached ? (
        <Button
          label={`Séance du jour : 4 × 6 à ${kg(load)}`} icon="play"
          onPress={() => begin(() => startSingle('Vers mon objectif', goal.exerciseId, 4, 6, load))}
        />
      ) : null}
      {goal.type === 'lift' && !load ? (
        <Txt v="small" c="muted">Fais cet exercice une première fois : je pourrai alors te proposer une séance à la bonne charge.</Txt>
      ) : null}
      <Button
        kind="danger" icon="trash" label="Supprimer l’objectif"
        onPress={async () => {
          if (!(await confirm('Supprimer cet objectif ?', 'Tes séances sont conservées.', 'Supprimer'))) return;
          router.back();
          deleteGoal(goal.id);
        }}
      />
    </Page>
  );
}
