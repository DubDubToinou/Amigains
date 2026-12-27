import { tr } from '@/i18n';

import { dayKey, daysBetween } from './format';
import type { Check, Workout } from './types';
import { bestOf } from './workout';

export const MIN_SESSIONS = 15;
const MIN_GROUP = 4;

export type Insight = {
  id: 'sommeil' | 'energie' | 'heure' | 'repos';
  title: string;
  a: { label: string; score: number; count: number };
  b: { label: string; score: number; count: number };
};

/** Écart, en %, entre la force d'une séance et la moyenne des trois précédentes sur les mêmes exercices. */
export function performances(workouts: Workout[]): { at: number; score: number }[] {
  const past = new Map<string, number[]>();
  const out: { at: number; score: number }[] = [];
  for (const w of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) {
    const gaps: number[] = [];
    for (const id of new Set(w.exercises.map((e) => e.exerciseId))) {
      const b = bestOf([w], id);
      const value = b.e1rm || b.seconds || b.reps;
      if (!value) continue;
      const before = past.get(id) ?? [];
      if (before.length >= 2) {
        const mean = before.slice(-3).reduce((n, x) => n + x, 0) / Math.min(3, before.length);
        gaps.push((value / mean - 1) * 100);
      }
      past.set(id, [...before, value]);
    }
    if (gaps.length) out.push({ at: w.startedAt, score: gaps.reduce((n, x) => n + x, 0) / gaps.length });
  }
  return out;
}

type Point = { at: number; score: number; check?: Check; rest: number | null };
const mean = (list: Point[]) => Math.round((list.reduce((n, p) => n + p.score, 0) / list.length) * 10) / 10;

/** Liens entre les habitudes et la force du jour. Vide tant qu'il n'y a pas assez de séances. */
export function insights(workouts: Workout[], checks: Check[]): { ready: number; list: Insight[] } {
  const perf = performances(workouts.filter((w) => !w.eased));
  const days = [...new Set(workouts.map((w) => dayKey(w.startedAt)))].sort();
  const points: Point[] = perf.map((p) => {
    const day = dayKey(p.at);
    const before = days.filter((d) => d < day).at(-1);
    return { ...p, check: checks.find((c) => c.date === day), rest: before ? daysBetween(before, day) : null };
  });
  if (points.length < MIN_SESSIONS) return { ready: points.length, list: [] };
  const hour = (p: Point) => new Date(p.at).getHours();
  const split = (
    id: Insight['id'], title: string, la: string, a: (p: Point) => boolean, lb: string, b: (p: Point) => boolean,
  ): Insight[] => {
    const [x, y] = [points.filter(a), points.filter(b)];
    if (x.length < MIN_GROUP || y.length < MIN_GROUP) return [];
    return [{
      id, title, a: { label: la, score: mean(x), count: x.length }, b: { label: lb, score: mean(y), count: y.length },
    }];
  };
  const list = [
    ...split('sommeil', tr('Le sommeil'), tr('Après 7 h de sommeil ou plus'), (p) => p.check?.sleep === 3,
      tr('Après moins de 7 h'), (p) => !!p.check && p.check.sleep < 3),
    ...split('energie', tr('Ton énergie'), tr('Quand elle est haute'), (p) => p.check?.energy === 3,
      tr('Quand elle est moyenne ou basse'), (p) => !!p.check && p.check.energy < 3),
    ...split('heure', tr('L’heure de ta séance'), tr('Avant 15 h'), (p) => hour(p) < 15, tr('Après 15 h'), (p) => hour(p) >= 15),
    ...split('repos', tr('Le repos avant'), tr('Après un jour de repos ou plus'), (p) => (p.rest ?? 0) >= 2,
      tr('Deux jours de suite'), (p) => p.rest === 1),
  ];
  const gap = (i: Insight) => Math.abs(i.a.score - i.b.score);
  return { ready: points.length, list: list.sort((x, y) => gap(y) - gap(x)) };
}
