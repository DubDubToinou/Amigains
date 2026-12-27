import { getExercise, type Zone } from '@/data/catalog';
import { localized } from '@/i18n';

import { dayKey } from './format';
import type { Workout } from './types';
import { bestOf, exerciseVolume, previousWeek, weekStart, workSets, type Best } from './workout';

export type Period = 'week' | 'month' | 'quarter' | 'year' | 'all';
export const PERIODS: { value: Period; label: string; days: number | null }[] = localized([
  { value: 'week', label: '7 j', days: 7 },
  { value: 'month', label: '30 j', days: 30 },
  { value: 'quarter', label: '3 mois', days: 90 },
  { value: 'year', label: '1 an', days: 365 },
  { value: 'all', label: 'Tout', days: null },
], ['label']);

const midnight = (now: number, daysBack: number) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysBack).getTime();
};

/** Séances de la période (aujourd'hui compris) et de la période précédente de même durée. */
export function split(workouts: Workout[], period: Period, now: number) {
  const days = PERIODS.find((p) => p.value === period)!.days;
  if (days === null) return { current: workouts, previous: null };
  const from = midnight(now, days - 1);
  const before = midnight(now, days * 2 - 1);
  return {
    current: workouts.filter((w) => w.startedAt >= from),
    previous: workouts.filter((w) => w.startedAt >= before && w.startedAt < from),
  };
}

export type Totals = { sessions: number; minutes: number; volume: number; sets: number; reps: number };

export function totals(workouts: Workout[]): Totals {
  const t: Totals = { sessions: workouts.length, minutes: 0, volume: 0, sets: 0, reps: 0 };
  for (const w of workouts) {
    t.minutes += Math.round((w.endedAt - w.startedAt) / 60000);
    for (const e of w.exercises) {
      const sets = workSets(e);
      t.sets += sets.length;
      t.volume += exerciseVolume(e);
      if (e.mode === 'reps') t.reps += sets.reduce((n, s) => n + (s.reps ?? 0), 0);
    }
  }
  return t;
}

export type ZoneStat = { zone: Zone; sets: number; share: number; volume: number; lastAt: number };

/** Séries par zone du corps, selon le muscle principal de chaque exercice. Étirements exclus. */
export function byZone(workouts: Workout[]): ZoneStat[] {
  const map = new Map<Zone, ZoneStat>();
  let total = 0;
  for (const w of workouts)
    for (const e of w.exercises) {
      const info = getExercise(e.exerciseId);
      const sets = workSets(e).length;
      if (!info || info.stretch || !sets) continue;
      const z = map.get(info.zone) ?? { zone: info.zone, sets: 0, share: 0, volume: 0, lastAt: 0 };
      z.sets += sets;
      z.volume += exerciseVolume(e);
      z.lastAt = Math.max(z.lastAt, w.startedAt);
      map.set(info.zone, z);
      total += sets;
    }
  return [...map.values()].map((z) => ({ ...z, share: z.sets / total })).sort((a, b) => b.sets - a.sets);
}

const MAIN: Zone[] = ['pectoraux', 'dos', 'epaules', 'bras', 'abdos', 'cuisses', 'mollets'];
/** Grandes zones sans aucune série sur la période. */
export const missingZones = (stats: ZoneStat[]) => MAIN.filter((z) => !stats.some((s) => s.zone === z));

/** Séries par muscle principal dans une zone. */
export function byMuscle(workouts: Workout[], zone: Zone): { muscle: string; sets: number }[] {
  const map = new Map<string, number>();
  for (const w of workouts)
    for (const e of w.exercises) {
      const info = getExercise(e.exerciseId);
      const sets = workSets(e).length;
      if (info?.zone === zone && !info.stretch && sets) map.set(info.muscle, (map.get(info.muscle) ?? 0) + sets);
    }
  return [...map].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets);
}

export type ExerciseStat = { exerciseId: string; sets: number; best: Best };

/** Exercices les plus pratiqués, dans une zone ou partout. `best` porte sur les séances fournies. */
export function topExercises(workouts: Workout[], zone?: Zone): ExerciseStat[] {
  const map = new Map<string, number>();
  for (const w of workouts)
    for (const e of w.exercises) {
      const info = getExercise(e.exerciseId);
      const sets = workSets(e).length;
      if (!info || info.stretch || !sets || (zone && info.zone !== zone)) continue;
      map.set(e.exerciseId, (map.get(e.exerciseId) ?? 0) + sets);
    }
  return [...map]
    .map(([exerciseId, sets]) => ({ exerciseId, sets, best: bestOf(workouts, exerciseId) }))
    .sort((a, b) => b.sets - a.sets);
}

/** Séries d'une zone sur les `count` dernières semaines, de la plus ancienne à la plus récente. */
export function weeklySets(workouts: Workout[], zone: Zone, count: number, now: number) {
  const weeks: { start: number; sets: number }[] = [];
  for (let k = weekStart(now), i = 0; i < count; i++, k = previousWeek(k)) weeks.unshift({ start: k, sets: 0 });
  const at = new Map(weeks.map((w) => [w.start, w]));
  for (const w of workouts) {
    const week = at.get(weekStart(w.startedAt));
    if (week) week.sets += byZone([w]).find((z) => z.zone === zone)?.sets ?? 0;
  }
  return weeks;
}

/** Calendrier : une colonne par semaine, lundi en haut. `null` pour les jours à venir. */
export function calendar(workouts: Workout[], count: number, now: number): (number | null)[][] {
  const sets = new Map<string, number>();
  for (const w of workouts) {
    const k = dayKey(w.startedAt);
    sets.set(k, (sets.get(k) ?? 0) + totals([w]).sets);
  }
  const today = dayKey(now);
  const cols: (number | null)[][] = [];
  for (let k = weekStart(now), i = 0; i < count; i++, k = previousWeek(k)) {
    const d = new Date(k);
    cols.unshift(
      Array.from({ length: 7 }, (_, j) => {
        const key = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + j));
        return key > today ? null : (sets.get(key) ?? 0);
      }),
    );
  }
  return cols;
}
