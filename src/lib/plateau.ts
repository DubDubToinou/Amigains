import { getExercise, searchExercises } from '@/data/catalog';
import { localized } from '@/i18n';

import type { Tweak, TweakKind, Workout } from './types';
import { bestOf, exerciseHistory } from './workout';

const DAY = 86400000;
export type Plateau = { exerciseId: string; e1rm: number; since: number; sessions: number };

/** Meilleure estimation de charge maximale par séance, séances allégées exclues. */
export const strengthHistory = (workouts: Workout[], exerciseId: string) =>
  exerciseHistory(workouts.filter((w) => !w.eased), exerciseId).filter((h) => h.best.e1rm > 0);

/**
 * Exercices qui n'avancent plus : pratiqués récemment, au moins trois fois depuis leur meilleure
 * performance, qui date de trois semaines ou plus.
 */
export function findPlateaus(workouts: Workout[], now: number): Plateau[] {
  const recent = new Set(
    workouts.filter((w) => now - w.startedAt <= 14 * DAY).flatMap((w) => w.exercises.map((e) => e.exerciseId)),
  );
  return [...recent].flatMap((exerciseId) => {
    const h = strengthHistory(workouts, exerciseId);
    if (h.length < 4) return [];
    const top = h.reduce((a, b) => (b.best.e1rm > a.best.e1rm ? b : a));
    const after = h.filter((x) => x.at > top.at).length;
    if (after < 3 || now - top.at < 21 * DAY) return [];
    return [{ exerciseId, e1rm: top.best.e1rm, since: top.at, sessions: after }];
  }).sort((a, b) => b.sessions - a.sessions);
}

export const FIXES: Record<TweakKind, { title: string; text: string; days: number }> = localized({
  leger: { title: 'Plus léger, plus long', text: 'Deux semaines à 80 % en séries de 12, puis on remonte.', days: 14 },
  variante: { title: 'Changer d’exercice', text: 'Un mouvement voisin pendant trois semaines, pour surprendre le muscle.', days: 21 },
  souffle: { title: 'Souffler une semaine', text: 'Moitié moins de séries, puis on reprend normalement.', days: 7 },
}, ['title', 'text']);

/** Mouvement voisin : même muscle, autre matériel, le plus courant d'abord. */
export function variantOf(exerciseId: string): string | null {
  const e = getExercise(exerciseId);
  if (!e) return null;
  return (
    searchExercises({ zone: e.zone }).find(
      (x) => x.id !== e.id && x.muscle === e.muscle && x.equipment !== e.equipment && x.mode === e.mode && !x.stretch,
    )?.id ?? null
  );
}

export const activeTweak = (tweaks: Tweak[], exerciseId: string, now: number) =>
  tweaks.find((t) => t.exerciseId === exerciseId && t.from <= now && now < t.until) ?? null;

/** Séances servant de référence de charge : celles d'avant un allègement, tant qu'on n'a pas remonté depuis. */
export function referenceWorkouts(workouts: Workout[], tweaks: Tweak[], exerciseId: string): Workout[] {
  const normal = workouts.filter((w) => !w.eased);
  const light = tweaks.find((t) => t.exerciseId === exerciseId && t.kind === 'leger');
  const kept = light ? normal.filter((w) => w.startedAt < light.from || w.startedAt >= light.until) : normal;
  return kept.some((w) => bestOf([w], exerciseId).reps || bestOf([w], exerciseId).seconds) ? kept : workouts;
}

