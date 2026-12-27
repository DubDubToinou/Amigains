import { dayKey } from './format';
import { sideMeasure } from './measures';
import type { ActiveWorkout, SetEntry, Workout, WorkoutExercise } from './types';

type AnyWorkout = Pick<Workout, 'exercises'>;

export const isFilled = (s: SetEntry, mode: 'reps' | 'time') =>
  mode === 'time' ? (s.seconds ?? 0) > 0 : (s.reps ?? 0) > 0;

export const workSets = (e: WorkoutExercise) => e.sets.filter((s) => s.done && s.kind === 'work');

export const exerciseVolume = (e: WorkoutExercise) =>
  e.mode === 'time' ? 0 : workSets(e).reduce((sum, s) => sum + (s.kg ?? 0) * (s.reps ?? 0), 0);

export const workoutVolume = (w: AnyWorkout) => w.exercises.reduce((sum, e) => sum + exerciseVolume(e), 0);

export const doneSetCount = (w: AnyWorkout) =>
  w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);

/** Formule d'Epley. Au-delà de 12 répétitions l'estimation n'est plus fiable. */
export function oneRepMax(kg: number, reps: number): number | null {
  if (kg <= 0 || reps < 1 || reps > 12) return null;
  return reps === 1 ? kg : Math.round(kg * (1 + reps / 30) * 10) / 10;
}

export type Best = { kg: number; reps: number; seconds: number; e1rm: number };

export function bestOf(workouts: AnyWorkout[], exerciseId: string): Best {
  const best: Best = { kg: 0, reps: 0, seconds: 0, e1rm: 0 };
  for (const w of workouts)
    for (const e of w.exercises) {
      if (e.exerciseId !== exerciseId) continue;
      const loaded = sideMeasure(e.exerciseId, e.mode) === 'kg';
      for (const s of workSets(e)) {
        best.kg = Math.max(best.kg, loaded ? (s.kg ?? 0) : 0);
        best.reps = Math.max(best.reps, s.reps ?? 0);
        best.seconds = Math.max(best.seconds, s.seconds ?? 0);
        best.e1rm = Math.max(best.e1rm, oneRepMax(s.kg ?? 0, s.reps ?? 0) ?? 0);
      }
    }
  return best;
}

export type RecordItem = { exerciseId: string; label: 'kg' | 'reps' | 'seconds'; value: number };

/** Records battus pendant `w` par rapport aux séances précédentes de chaque exercice. */
export function newRecords(w: Workout, all: Workout[]): RecordItem[] {
  const before = all.filter((o) => o.id !== w.id && o.startedAt < w.startedAt);
  const out: RecordItem[] = [];
  for (const exerciseId of new Set(w.exercises.map((e) => e.exerciseId))) {
    const known = before.some((o) =>
      o.exercises.some((e) => e.exerciseId === exerciseId && workSets(e).length > 0),
    );
    if (!known) continue; // La première fois sert de référence, ce n'est pas un record.
    const prev = bestOf(before, exerciseId);
    const now = bestOf([w], exerciseId);
    if (now.kg > prev.kg) out.push({ exerciseId, label: 'kg', value: now.kg });
    else if (now.kg === 0 && prev.kg === 0 && now.reps > prev.reps)
      out.push({ exerciseId, label: 'reps', value: now.reps });
    if (now.seconds > prev.seconds) out.push({ exerciseId, label: 'seconds', value: now.seconds });
  }
  return out;
}

/** Dernières séries validées pour un exercice, `workouts` étant trié du plus récent au plus ancien. */
export function lastPerformance(workouts: Workout[], exerciseId: string): SetEntry[] | null {
  for (const w of workouts) {
    const sets = setsOf(w, exerciseId);
    if (sets.length) return sets;
  }
  return null;
}

/** Séries de travail validées d'un exercice dans une séance. */
export const setsOf = (w: AnyWorkout, exerciseId: string) =>
  w.exercises.filter((e) => e.exerciseId === exerciseId).flatMap(workSets);

/** Arrondi au plus petit disque courant, sans jamais tomber à zéro. */
export const roundKg = (n: number) => Math.max(2.5, Math.round(n / 2.5) * 2.5);

/** Transforme la séance en cours en séance terminée : seules les séries validées sont gardées. */
export function finishWorkout(a: ActiveWorkout, endedAt: number): Workout | null {
  const exercises = a.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => e.sets.length > 0);
  if (!exercises.length) return null;
  return { id: a.id, title: a.title, startedAt: a.startedAt, endedAt, exercises, ...(a.eased ? { eased: true } : null) };
}

/** Lundi de la semaine contenant `time`, à minuit heure locale. */
export function weekStart(time: number): number {
  const d = new Date(time);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
}

export const previousWeek = (start: number) => {
  const d = new Date(start);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 7).getTime();
};

export const nextWeek = (start: number) => {
  const d = new Date(start);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7).getTime();
};

/** Jours d'entraînement de la semaine, lundi en premier. */
export function weekDays(workouts: Workout[], now: number): boolean[] {
  const start = new Date(weekStart(now));
  const done = new Set(workouts.map((w) => dayKey(w.startedAt)));
  return Array.from({ length: 7 }, (_, i) =>
    done.has(dayKey(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))),
  );
}

/** Volume des `count` dernières semaines, de la plus ancienne à la plus récente. */
export function weeklyVolume(workouts: Workout[], count: number, now: number) {
  const weeks: { start: number; volume: number }[] = [];
  for (let k = weekStart(now), i = 0; i < count; i++, k = previousWeek(k)) weeks.unshift({ start: k, volume: 0 });
  const byStart = new Map(weeks.map((w) => [w.start, w]));
  for (const w of workouts) {
    const week = byStart.get(weekStart(w.startedAt));
    if (week) week.volume += workoutVolume(w);
  }
  return weeks;
}

/** Meilleure charge par séance pour un exercice, de la plus ancienne à la plus récente. */
export function exerciseHistory(workouts: Workout[], exerciseId: string) {
  return workouts
    .filter((w) => w.exercises.some((e) => e.exerciseId === exerciseId && workSets(e).length > 0))
    .map((w) => ({ workoutId: w.id, at: w.startedAt, best: bestOf([w], exerciseId) }))
    .reverse();
}
