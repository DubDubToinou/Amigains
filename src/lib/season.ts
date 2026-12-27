import { getExercise, searchExercises } from '@/data/catalog';
import { localized } from '@/i18n';

import type { Season, Settings, Workout } from './types';
import { newRecords, nextWeek, roundKg, weekStart, workSets, workoutVolume, bestOf } from './workout';
import { targetFor } from './targets';

export const SEASON_WEEKS = 12;

export const BLOCKS = localized([
  { from: 1, to: 4, name: 'Poser le geste', hint: 'Séries de 10, charges modérées' },
  { from: 5, to: 8, name: 'Monter les charges', hint: 'Séries de 6, plus lourd chaque semaine' },
  { from: 9, to: 11, name: 'Aller chercher le record', hint: 'Séries de 3, lourd' },
  { from: 12, to: 12, name: 'Test final', hint: 'Une tentative de record, puis repos' },
], ['name', 'hint']);
export const blockAt = (week: number) => BLOCKS.find((b) => week >= b.from && week <= b.to)!;

/** Séries conseillées la semaine `week` (1 à 12), selon la charge maximale estimée. */
export function prescription(week: number, maxKg: number): { sets: number; reps: number; kg: number; restSec: number } {
  const at = (pct: number) => roundKg(maxKg * pct);
  if (week <= 4) return { sets: 4, reps: 10, kg: at(0.62 + 0.02 * week), restSec: 120 };
  if (week <= 8) return { sets: 4, reps: 6, kg: at(0.74 + 0.02 * (week - 4)), restSec: 150 };
  if (week <= 11) return { sets: 4, reps: 3, kg: at(0.84 + 0.02 * (week - 8)), restSec: 180 };
  return { sets: 1, reps: 1, kg: Math.max(at(1.02), roundKg(maxKg) + 2.5), restSec: 240 };
}

export const seasonEnd = (s: Season) => {
  let end = s.start;
  for (let i = 0; i < SEASON_WEEKS; i++) end = nextWeek(end);
  return end;
};

/** Semaine en cours, de 1 à 12, ou 13 quand la saison est finie. */
export function seasonWeek(s: Season, now: number): number {
  let week = 1;
  for (let k = nextWeek(s.start); k <= now && week <= SEASON_WEEKS; k = nextWeek(k)) week++;
  return week;
}

export const seasonWorkouts = (s: Season, workouts: Workout[]) =>
  workouts.filter((w) => w.startedAt >= s.start && w.startedAt < Math.min(seasonEnd(s), s.endedAt ?? Infinity));

export type Recap = {
  sessions: number; minutes: number; volume: number; records: number; weeks: boolean[];
  fromKg: number; toKg: number; bestWeek: { week: number; volume: number } | null;
};

const counted = (w: Workout) => w.exercises.reduce((n, e) => n + workSets(e).length, 0) >= 3;

export function seasonRecap(
  s: Season, workouts: Workout[], settings: Pick<Settings, 'weeklyTarget' | 'weeklyTargets'>,
): Recap {
  const mine = seasonWorkouts(s, workouts);
  const per = Array.from({ length: SEASON_WEEKS }, () => ({ start: 0, sessions: 0, volume: 0 }));
  for (let i = 0, k = s.start; i < SEASON_WEEKS; i++, k = nextWeek(k)) per[i].start = k;
  for (const w of mine) {
    const slot = per.find((p) => p.start === weekStart(w.startedAt));
    if (!slot) continue;
    if (counted(w)) slot.sessions++;
    slot.volume += workoutVolume(w);
  }
  const top = per.reduce((a, b) => (b.volume > a.volume ? b : a));
  return {
    sessions: mine.length,
    minutes: mine.reduce((n, w) => n + Math.round((w.endedAt - w.startedAt) / 60000), 0),
    volume: mine.reduce((n, w) => n + workoutVolume(w), 0),
    records: mine.reduce((n, w) => n + newRecords(w, workouts).length, 0),
    weeks: per.map((p) => p.sessions >= targetFor(settings, p.start)),
    fromKg: s.startKg, toKg: Math.max(s.startKg, bestOf(mine, s.exerciseId).e1rm),
    bestWeek: top.volume ? { week: per.indexOf(top) + 1, volume: top.volume } : null,
  };
}

/** Deux exercices courants de la même zone pour compléter la séance de la saison. */
export function accessories(exerciseId: string): string[] {
  const e = getExercise(exerciseId);
  if (!e) return [];
  return searchExercises({ zone: e.zone })
    .filter((x) => x.id !== e.id && !x.stretch && x.mode === 'reps' && x.equipment !== e.equipment)
    .slice(0, 2)
    .map((x) => x.id);
}
