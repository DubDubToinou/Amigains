import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { exerciseName, getExercise } from '@/data/catalog';
import { OBJECTIVES } from '@/data/programs';
import { savedName, tr } from '@/i18n';
import { clock, num } from '@/lib/format';
import { routinesFull, usePremium } from '@/lib/premium';
import { routineItems } from '@/lib/routine-from';
import type { Routine } from '@/lib/types';
import { setDraft, useDraft } from '@/store/draft';
import { deleteRoutine, getState, saveRoutine, useStore } from '@/store/store';
import { ExerciseThumb } from '@/ui/exercise-visual';
import { confirm } from '@/ui/dialogs';
import { Button, Card, Field, IconButton, Page, Row, Txt } from '@/ui/kit';
import { openPremium } from '@/ui/premium';

type Item = Routine['exercises'][number];

function Stepper({ label, value, onStep }: { label: string; value: string; onStep: (d: -1 | 1) => void }) {
  const small = { minHeight: 42, paddingVertical: 4, paddingHorizontal: 16 };
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Txt style={{ flex: 1 }}>{label}</Txt>
      <Button kind="plain" label="−" style={small} onPress={() => onStep(-1)} />
      <Txt v="strong" style={{ width: 52, textAlign: 'center' }}>{value}</Txt>
      <Button kind="plain" label="+" style={small} onPress={() => onStep(1)} />
    </Row>
  );
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

export default function RoutineScreen() {
  /** `from` : séance dont le nouveau programme reprend les exercices. */
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const exists = useStore((s) => s.routines.some((r) => r.id === id));
  const { locked } = usePremium();
  const draft = useDraft();

  useEffect(() => {
    const { routines, workouts, settings } = getState();
    const w = workouts.find((x) => x.id === from);
    setDraft(routines.find((r) => r.id === id) ?? {
      id, name: w && w.title !== 'Séance libre' ? w.title : '', exercises: w ? routineItems(w, OBJECTIVES[settings.objective].reps) : [],
    });
    return () => setDraft(null);
  }, [id, from]);

  if (!draft) return <Page>{null}</Page>;
  const patch = (i: number, p: Partial<Item>) =>
    setDraft({ ...draft, exercises: draft.exercises.map((e, j) => (j === i ? { ...e, ...p } : e)) });
  const move = (i: number, d: -1 | 1) => {
    const exercises = [...draft.exercises];
    [exercises[i], exercises[i + d]] = [exercises[i + d], exercises[i]];
    setDraft({ ...draft, exercises });
  };

  return (
    <Page>
      <Field
        label={tr('Nom du programme')} placeholder={tr('Haut du corps')} maxLength={60} value={savedName(draft.name)}
        onChangeText={(name) => setDraft({ ...draft, name })}
      />
      {draft.exercises.map((e, i) => (
        <Card key={i}>
          <Row>
            <ExerciseThumb exercise={getExercise(e.exerciseId)} size={44} />
            <Txt v="heading" style={{ flex: 1 }}>{exerciseName(e.exerciseId)}</Txt>
            {i > 0 ? <IconButton icon="up" label={tr('Monter')} onPress={() => move(i, -1)} /> : null}
            {i < draft.exercises.length - 1 ? <IconButton icon="down" label={tr('Descendre')} onPress={() => move(i, 1)} /> : null}
            <IconButton
              icon="trash" label={tr('Retirer')}
              onPress={() => setDraft({ ...draft, exercises: draft.exercises.filter((_, j) => j !== i) })}
            />
          </Row>
          <Stepper label={tr('Séries')} value={num(e.sets)} onStep={(d) => patch(i, { sets: clamp(e.sets + d, 1, 12) })} />
          {getExercise(e.exerciseId)?.mode === 'time' ? null : (
            <Stepper label={tr('Répétitions')} value={num(e.reps)} onStep={(d) => patch(i, { reps: clamp(e.reps + d, 1, 50) })} />
          )}
          <Stepper label={tr('Repos')} value={clock(e.restSec)} onStep={(d) => patch(i, { restSec: clamp(e.restSec + d * 15, 0, 600) })} />
        </Card>
      ))}
      <Button
        kind="plain" icon="plus" label={tr('Ajouter des exercices')}
        onPress={() => router.push({ pathname: '/pick', params: { to: 'routine' } })}
      />
      <Button
        label={tr('Enregistrer')} disabled={!draft.exercises.length}
        onPress={() => {
          if (!exists && routinesFull(getState().routines.length, locked)) return openPremium();
          saveRoutine({ ...draft, name: draft.name.trim() || 'Mon programme' });
          router.back();
        }}
      />
      {exists ? (
        <Button
          kind="danger" icon="trash" label={tr('Supprimer le programme')}
          onPress={async () => {
            if (!(await confirm(tr('Supprimer ce programme ?'), tr('Tes séances passées sont conservées.'), tr('Supprimer'), 'danger'))) return;
            deleteRoutine(id);
            router.back();
          }}
        />
      ) : null}
    </Page>
  );
}
