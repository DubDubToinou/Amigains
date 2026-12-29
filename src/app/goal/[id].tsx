import { router, useLocalSearchParams } from 'expo-router';

import { tr } from '@/i18n';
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
  if (!goal) return <Page><Empty title={tr('Objectif introuvable')} text={tr('Il a peut-être été supprimé.')} /></Page>;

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
    : r.late ? { title: tr('Échéance passée'), text: tr('Le chemin s’arrête là. Crée un nouvel objectif avec une date plus lointaine : tes progrès restent acquis.') }
    : path.likely ? {
        title: tr('Chemin recalculé'),
        text: tr('L’étape {0} est au {1}. À ton rythme actuel, tu arriverais plutôt vers le {2}. C’est une estimation, une séance de plus par semaine la rapproche.', t.value(next.value), dayLabel(next.date), dayLabel(path.likely)),
      }
    : gap >= 3 ? {
        title: tr('Chemin recalculé'),
        text: tr('L’étape {0} {1} au {2}, {3} {4} que prévu. La date finale tient toujours.', t.value(next.value), path.shift > 0 ? tr('passe') : tr('avance'), dayLabel(next.date), plural(gap, 'jour'), path.shift > 0 ? tr('plus tard') : tr('plus tôt')),
      }
    : { title: tr('Tu es dans les temps'), text: tr('Prochaine étape : {0}, le {1}.', t.value(next.value), dayLabel(next.date)) };

  return (
    <Page>
      <Txt v="title">{t.title}</Txt>
      <GlossCard>
        <Row style={{ alignItems: 'flex-start' }}>
          <Figure gloss value={t.value(r.current)} label={tr('aujourd’hui')} />
          <Figure gloss value={t.value(goal.target)} label={tr('objectif')} />
          {days !== null && days > 0 && !r.reached ? (
            <Figure gloss value={days >= 14 ? tr('{0} sem.', Math.round(days / 7)) : plural(days, 'jour')} label={tr('devant toi')} />
          ) : null}
        </Row>
        <Meter ratio={r.ratio} color="#FFFFFF" label={t.title} />
        <Txt c="onGlossMuted">
          {r.reached ? tr('Objectif atteint. Bravo.')
            : 'start' in goal && goal.start ? tr('Départ à {0}. {1} % du chemin est fait.', t.value(goal.start), Math.round(r.ratio * 100))
            : tr('{0} % du chemin est fait.', Math.round(r.ratio * 100))}
        </Txt>
      </GlossCard>

      {news ? <Info icon="swap" title={news.title} text={news.text} /> : null}
      {moved ? (
        <Info icon="pause" title={tr('Ta pause est comptée')} text={tr('L’échéance est passée du {0} au {1}.', dayLabel(goal.deadline!), dayLabel(path.deadline!))} />
      ) : null}

      <Timeline
        items={path.steps.map((s, i) => ({
          key: String(s.value), title: t.value(s.value),
          text: s.done ? (s.date ? tr('Passé le {0}', dayLabel(s.date)) : tr('Passé')) : s.date ? tr('Le {0}', dayLabel(s.date)) : tr('À ton rythme'),
          state: s.done ? 'done' as const : i === path.steps.length - 1 ? 'final' as const : s === next ? 'now' as const : 'next' as const,
        }))}
      />

      {goal.type === 'lift' && load && !r.reached ? (
        <Button
          label={tr('Séance du jour : 4 × 6 à {0}', kg(load))} icon="play"
          onPress={() => begin(() => startSingle('Vers mon objectif', goal.exerciseId, 4, 6, load))}
        />
      ) : null}
      {goal.type === 'lift' && !load ? (
        <Txt v="small" c="muted">{tr('Fais cet exercice une première fois : je pourrai alors te proposer une séance à la bonne charge.')}</Txt>
      ) : null}
      <Button
        kind="danger" icon="trash" label={tr('Supprimer l’objectif')}
        onPress={async () => {
          if (!(await confirm(tr('Supprimer cet objectif ?'), tr('Tes séances sont conservées.'), tr('Supprimer'), 'danger'))) return;
          router.back();
          deleteGoal(goal.id);
        }}
      />
    </Page>
  );
}
