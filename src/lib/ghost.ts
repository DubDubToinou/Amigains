import { localized } from '@/i18n';

import type { GhostPick, SetEntry, Workout } from './types';
import { setsOf } from './workout';

const DAY = 86400000;
export type Unit = 'kg' | 'reps' | 'seconds';
export type Ghost = { at: number; sets: SetEntry[] };

export const GHOSTS: { value: GhostPick; label: string }[] = localized([
  { value: 'avant', label: 'Il y a 2 mois' },
  { value: 'derniere', label: 'Dernière fois' },
  { value: 'record', label: 'Meilleure séance' },
], ['label']);

const unitOf = (sets: SetEntry[], mode: 'reps' | 'time'): Unit =>
  mode === 'time' ? 'seconds' : sets.some((s) => (s.kg ?? 0) > 0) ? 'kg' : 'reps';

const points = (s: SetEntry, unit: Unit) =>
  unit === 'seconds' ? (s.seconds ?? 0) : unit === 'reps' ? (s.reps ?? 0) : (s.kg ?? 0) * (s.reps ?? 0);
const total = (sets: SetEntry[], unit: Unit) => sets.reduce((n, s) => n + points(s, unit), 0);

/** Retrouve la séance passée à affronter, ou `null` si l'exercice n'a pas encore d'histoire. */
export function findGhost(
  workouts: Workout[], exerciseId: string, mode: 'reps' | 'time', pick: GhostPick, now: number,
): Ghost | null {
  const all = workouts
    .map((w) => ({ at: w.startedAt, sets: setsOf(w, exerciseId) }))
    .filter((g) => g.sets.length && g.at < now)
    .sort((a, b) => b.at - a.at);
  if (pick === 'derniere') return all[0] ?? null;
  if (pick === 'record') {
    const unit = unitOf(all.flatMap((g) => g.sets), mode);
    return all.reduce<Ghost | null>((best, g) => (!best || total(g.sets, unit) > total(best.sets, unit) ? g : best), null);
  }
  // Le plus proche de deux mois, avec au moins quatre semaines de recul.
  const gap = (g: Ghost) => Math.abs(now - g.at - 56 * DAY);
  return all.filter((g) => now - g.at >= 28 * DAY).sort((a, b) => gap(a) - gap(b))[0] ?? null;
}

export type Race = {
  unit: Unit;
  mine: number;
  /** Total du fantôme au même nombre de séries, puis à la fin de sa séance. */
  ghost: number;
  ghostTotal: number;
  lead: number;
  /** Répétitions ou secondes à faire sur la prochaine série pour être devant. `null` si déjà acquis ou incalculable. */
  need: number | null;
};

export function race(done: SetEntry[], next: SetEntry | undefined, ghost: Ghost, mode: 'reps' | 'time'): Race {
  const unit = unitOf([...ghost.sets, ...done], mode);
  const mine = total(done, unit);
  const same = total(ghost.sets.slice(0, done.length), unit);
  const after = total(ghost.sets.slice(0, done.length + 1), unit);
  const per = unit === 'kg' ? (next?.kg ?? 0) : 1;
  const missing = after - mine;
  return {
    unit, mine, ghost: same, ghostTotal: total(ghost.sets, unit), lead: mine - same,
    need: next && per > 0 && missing >= 0 ? Math.floor(missing / per) + 1 : null,
  };
}
