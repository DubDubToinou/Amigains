import { router } from 'expo-router';
import { useState } from 'react';

import { EXERCISES, exerciseName, searchExercises } from '@/data/catalog';
import { dayKey, parseDate, parseNum } from '@/lib/format';
import { newId } from '@/lib/id';
import type { Goal } from '@/lib/types';
import { bestOf } from '@/lib/workout';
import { addGoal, getState } from '@/store/store';
import { notice } from '@/ui/dialogs';
import { Button, Card, Chip, Field, ListRow, Page, Row, Txt } from '@/ui/kit';

const TYPES: { value: Goal['type']; label: string; field: string; placeholder: string }[] = [
  { value: 'lift', label: 'Charge sur un exercice', field: 'Poids à atteindre (kg)', placeholder: '100' },
  { value: 'sessions', label: 'Nombre de séances', field: 'Nombre de séances', placeholder: '20' },
  { value: 'volume', label: 'Volume total', field: 'Volume à soulever (kg)', placeholder: '50000' },
  { value: 'bodyweight', label: 'Poids de corps', field: 'Poids visé (kg)', placeholder: '75' },
];

export default function GoalNew() {
  const [type, setType] = useState<Goal['type']>('lift');
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [target, setTarget] = useState('');
  const [start, setStart] = useState(() => String(getState().weights.at(-1)?.kg ?? '').replace('.', ','));
  const [date, setDate] = useState('');
  const t = TYPES.find((x) => x.value === type)!;
  const found = query.trim() ? searchExercises({ query }).slice(0, 6) : EXERCISES.length ? searchExercises({}).slice(0, 4) : [];

  const save = () => {
    const n = parseNum(target);
    if (!n) return notice('Cible manquante', 'Indique un nombre supérieur à zéro.');
    const deadline = date.trim() ? parseDate(date) : null;
    if (date.trim() && !deadline) return notice('Date non reconnue', 'Écris-la sous la forme 31/12/2027.');
    if (deadline && deadline < dayKey(Date.now())) return notice('Date déjà passée', 'Choisis une date à venir.');
    const base = { id: newId(), createdAt: Date.now(), deadline };
    if (type === 'lift') {
      if (!exerciseId) return notice('Exercice manquant', 'Choisis l’exercice concerné.');
      const best = bestOf(getState().workouts, exerciseId).kg;
      if (best >= n) return notice('Déjà atteint', `Tu as déjà soulevé ${String(best).replace('.', ',')} kg. Vise plus haut.`);
      addGoal({ ...base, type, exerciseId, target: n, start: best });
    } else if (type === 'bodyweight') {
      const from = parseNum(start);
      if (!from) return notice('Poids actuel manquant', 'Il sert de point de départ.');
      if (from === n) return notice('Déjà atteint', 'Ton poids actuel est déjà ta cible.');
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
            <ListRow title={exerciseName(exerciseId)} subtitle="Toucher pour changer" onPress={() => setExerciseId(null)} />
          </Card>
        ) : (
          <Card>
            <Field label="Exercice" placeholder="Rechercher" value={query} onChangeText={setQuery} autoCorrect={false} />
            {found.map((e) => <ListRow key={e.id} title={e.name} onPress={() => setExerciseId(e.id)} />)}
            {found.length ? null : <Txt c="muted">Aucun exercice trouvé.</Txt>}
          </Card>
        )
      ) : null}
      {type === 'bodyweight' ? (
        <Field label="Poids actuel (kg)" keyboardType="decimal-pad" value={start} onChangeText={setStart} maxLength={6} />
      ) : null}
      <Field label={t.field} placeholder={t.placeholder} keyboardType="decimal-pad" value={target} onChangeText={setTarget} maxLength={9} />
      <Field
        label="Date limite (facultatif)" placeholder="31/12/2027" keyboardType="numbers-and-punctuation"
        value={date} onChangeText={setDate} maxLength={10}
      />
      <Button label="Créer l’objectif" onPress={save} />
    </Page>
  );
}
