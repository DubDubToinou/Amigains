import { router } from 'expo-router';
import { useState } from 'react';

import { EXERCISES, exerciseName, getExercise, searchExercises } from '@/data/catalog';
import { localized, tr } from '@/i18n';
import { dayKey, num, parseDate, parseNum } from '@/lib/format';
import { newId } from '@/lib/id';
import { barMode } from '@/lib/plates';
import type { Goal } from '@/lib/types';
import { bestOf } from '@/lib/workout';
import { addGoal, getState, useStore } from '@/store/store';
import { notice } from '@/ui/dialogs';
import { Button, Card, Chip, Field, ListRow, Page, Row, Txt } from '@/ui/kit';

const TYPES: { value: Goal['type']; label: string; field: string; placeholder: string }[] = localized([
  { value: 'lift', label: 'Charge sur un exercice', field: 'Poids à atteindre (kg)', placeholder: '100' },
  { value: 'sessions', label: 'Nombre de séances', field: 'Nombre de séances', placeholder: '20' },
  { value: 'volume', label: 'Volume total', field: 'Volume à soulever (kg)', placeholder: '50000' },
  { value: 'bodyweight', label: 'Poids de corps', field: 'Poids visé (kg)', placeholder: '75' },
], ['label', 'field']);

export default function GoalNew() {
  const [type, setType] = useState<Goal['type']>('lift');
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState('');
  const [start, setStart] = useState(() => {
    const kg = getState().weights.at(-1)?.kg;
    return kg ? num(kg) : '';
  });
  const [date, setDate] = useState('');
  const barKg = useStore((s) => s.settings.barKg);
  const platesOnly = type === 'lift' && !!exerciseId && barMode(getExercise(exerciseId)?.equipment, barKg) === 'disques';
  const t = TYPES.find((x) => x.value === type)!;
  const found = query.trim() ? searchExercises({ query }).slice(0, 6) : EXERCISES.length ? searchExercises({}).slice(0, 4) : [];

  const save = () => {
    const n = parseNum(target);
    if (!n) return notice(tr('Cible manquante'), tr('Indique un nombre supérieur à zéro.'));
    const deadline = date.trim() ? parseDate(date) : null;
    if (date.trim() && !deadline) return notice(tr('Date non reconnue'), tr('Écris-la sous la forme 31/12/2027.'));
    if (deadline && deadline < dayKey(Date.now())) return notice(tr('Date déjà passée'), tr('Choisis une date à venir.'));
    const base = { id: newId(), createdAt: Date.now(), deadline };
    if (type === 'lift') {
      if (!exerciseId) return notice(tr('Exercice manquant'), tr('Choisis l’exercice concerné.'));
      const best = bestOf(getState().workouts, exerciseId).kg;
      if (best >= n) return notice(tr('Déjà atteint'), tr('Tu as déjà soulevé {0} kg. Vise plus haut.', num(best)));
      addGoal({ ...base, type, exerciseId, target: n, start: best });
    } else if (type === 'bodyweight') {
      const from = parseNum(start);
      if (!from) return notice(tr('Poids actuel manquant'), tr('Il sert de point de départ.'));
      if (from === n) return notice(tr('Déjà atteint'), tr('Ton poids actuel est déjà ta cible.'));
      addGoal({ ...base, type, target: n, start: from });
    } else addGoal({ ...base, type, target: type === 'sessions' ? Math.max(1, Math.round(n)) : n });
    router.back();
  };

  return (
    <Page>
      <Row style={{ flexWrap: 'wrap' }}>
        {TYPES.map((x) => <Chip key={x.value} label={x.label} on={x.value === type} onPress={() => setType(x.value)} />)}
      </Row>
      {type === 'lift' ? (
        exerciseId ? (
          <Card style={{ paddingVertical: 8 }}>
            <ListRow title={exerciseName(exerciseId)} subtitle={tr('Toucher pour changer')} onPress={() => setExerciseId(null)} />
          </Card>
        ) : (
          <Card>
            <Field label={tr('Exercice')} placeholder={tr('Rechercher')} value={query} onChangeText={setQuery} autoCorrect={false} />
            {found.map((e) => <ListRow key={e.id} title={e.name} onPress={() => setExerciseId(e.id)} />)}
            {found.length ? null : <Txt c="muted">{tr('Aucun exercice trouvé.')}</Txt>}
          </Card>
        )
      ) : null}
      {type === 'bodyweight' ? (
        <Field label={tr('Poids actuel (kg)')} keyboardType="decimal-pad" value={start} onChangeText={setStart} maxLength={6} />
      ) : null}
      <Field label={t.field} placeholder={t.placeholder} keyboardType="decimal-pad" value={target} onChangeText={setTarget} maxLength={9} />
      {platesOnly ? <Txt v="small" c="muted">{tr('Compte seulement les disques, des deux côtés, sans la barre.')}</Txt> : null}
      <Field
        label={tr('Date limite (facultatif)')} placeholder="31/12/2027" keyboardType="numbers-and-punctuation"
        value={date} onChangeText={setDate} maxLength={10}
      />
      <Button label={tr('Créer l’objectif')} onPress={save} />
    </Page>
  );
}
