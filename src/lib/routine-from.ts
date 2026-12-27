import { PROGRAMS } from '@/data/programs';

import type { Routine, Workout } from './types';
import { workSets } from './workout';

type Item = Routine['exercises'][number];

const MIN_EXERCISES = 3;
const MIN_SETS = 8;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Exercices d'une séance, prêts pour l'éditeur de programme. `reps` sert aux exercices mesurés en temps. */
export function routineItems(w: Pick<Workout, 'exercises'>, reps: number): Item[] {
  const items = new Map<string, { sets: number; reps: number[]; restSec: number }>();
  for (const e of w.exercises) {
    const sets = workSets(e);
    if (!sets.length) continue;
    const item = items.get(e.exerciseId) ?? { sets: 0, reps: [], restSec: e.restSec };
    item.sets += sets.length;
    if (e.mode === 'reps') item.reps.push(...sets.map((s) => s.reps ?? 0));
    items.set(e.exerciseId, item);
  }
  // Répétitions du milieu : une dernière série ratée ne change pas le programme.
  return [...items].map(([exerciseId, x]) => ({
    exerciseId, sets: clamp(x.sets, 1, 12), restSec: clamp(x.restSec, 0, 600),
    reps: clamp(x.reps.sort((a, b) => a - b)[Math.floor(x.reps.length / 2)] ?? reps, 1, 50),
  }));
}

/** Au moins trois exercices sur quatre en commun. */
function similar(a: string[], b: string[]) {
  const [x, y] = [new Set(a), new Set(b)];
  const shared = [...x].filter((id) => y.has(id)).length;
  return shared / (x.size + y.size - shared) >= 0.75;
}

/** Une séance libre mérite un programme si elle est assez fournie, pas allégée, et encore jamais enregistrée. */
export function worthRoutine(w: Workout, routines: Routine[]): boolean {
  const items = routineItems(w, 1);
  if (w.eased || items.length < MIN_EXERCISES || items.reduce((n, x) => n + x.sets, 0) < MIN_SETS) return false;
  const ids = items.map((x) => x.exerciseId);
  return ![...routines.map((r) => r.exercises.map((e) => e.exerciseId)), ...PROGRAMS.map((p) => p.exerciseIds)]
    .some((other) => similar(ids, other));
}
