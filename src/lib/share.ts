import { exerciseName, translateExercise } from '@/data/catalog';
import { getLanguage, inFrench, savedName, tr } from '@/i18n';

import type { SharedWorkout } from './community';
import { kg, num, plural } from './format';
import { setText } from './measures';
import type { SetEntry, Workout, WorkoutExercise } from './types';
import { bestOf, doneSetCount, workoutVolume, workSets } from './workout';

const longest = (e: WorkoutExercise) =>
  workSets(e).reduce((a, s) => ((s.seconds ?? 0) > (a.seconds ?? 0) ? s : a), { kg: null, reps: null, seconds: 0 } as Pick<SetEntry, 'kg' | 'reps' | 'seconds' | 'setting'>);

/**
 * Résumé public d'une séance : rien d'autre que ce qui est affiché dans l'aperçu avant publication.
 * Publié en français quelle que soit la langue, puis traduit chez la personne qui le lit.
 */
export const shareable = (w: Workout): SharedWorkout => inFrench(() => summary(w));

/** Traduit un résumé reçu. Les textes écrits par la personne restent tels quels. */
export const translateShared = (w: SharedWorkout): SharedWorkout => ({
  ...w, title: savedName(w.title),
  exercises: w.exercises.map((e) => ({ ...e, name: translateExercise(e.name), best: translateBest(e.best) })),
});

/** « 8 rép. », « 30:00, pente 12,5 % » : seuls les mots connus et la virgule décimale changent. */
function translateBest(text: string): string {
  if (getLanguage() === 'fr') return text;
  return text
    .replace(/(\d)\u202f(?=\d{3})/g, '$1,')
    .replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2')
    .replace(/rép\.|pente|résistance|niveau/g, (word) => tr(word));
}

function summary(w: Workout): SharedWorkout {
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
          e.mode === 'time' ? setText(e.exerciseId, 'time', longest(e))
          : best.kg ? `${kg(best.kg)} × ${num(Math.max(0, ...top))}`
          : plural(best.reps, 'rép.', 'rép.'),
      };
    }),
  };
}
