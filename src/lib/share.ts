import { exerciseName } from '@/data/catalog';

import type { SharedWorkout } from './community';
import { clock, kg, num, plural } from './format';
import type { Workout } from './types';
import { bestOf, doneSetCount, workoutVolume, workSets } from './workout';

/** Résumé public d'une séance : rien d'autre que ce qui est affiché dans l'aperçu avant publication. */
export function shareable(w: Workout): SharedWorkout {
  return {
    title: w.title,
    durationSec: Math.round((w.endedAt - w.startedAt) / 1000),
    volumeKg: workoutVolume(w),
    sets: doneSetCount(w),
    exercises: w.exercises.map((e) => {
      const best = bestOf([{ exercises: [e] }], e.exerciseId);
      const top = workSets(e).filter((s) => (s.kg ?? 0) === best.kg).map((s) => s.reps ?? 0);
      return {
        name: exerciseName(e.exerciseId),
        sets: e.sets.length,
        best:
          e.mode === 'time' ? clock(best.seconds)
          : best.kg ? `${kg(best.kg)} × ${num(Math.max(0, ...top))}`
          : plural(best.reps, 'rép.', 'rép.'),
      };
    }),
  };
}
