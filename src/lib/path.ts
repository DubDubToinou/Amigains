import { addDays, dayKey, daysBetween } from './format';
import { shiftDeadline } from './pause';
import type { BodyWeight, Goal, Pause, Workout } from './types';
import { setsOf, workoutVolume } from './workout';

export type PathStep = { value: number; date: string | null; done: boolean };
export type GoalPath = {
  steps: PathStep[];
  /** Prochaine étape : jours de retard (positif) ou d'avance (négatif) sur le plan de départ. */
  shift: number;
  deadline: string | null;
  /** Date d'arrivée au rythme réel, quand elle dépasse nettement l'échéance. */
  likely: string | null;
};

/** Valeur de l'objectif dans le temps, meilleure atteinte jusque-là. Du plus ancien au plus récent. */
function track(goal: Goal, workouts: Workout[], weights: BodyWeight[]): { date: string; value: number }[] {
  const since = dayKey(goal.createdAt);
  if (goal.type === 'bodyweight') return weights.filter((w) => w.date >= since).map((w) => ({ date: w.date, value: w.kg }));
  const list = workouts.filter((w) => w.startedAt >= goal.createdAt).sort((a, b) => a.startedAt - b.startedAt);
  let value = goal.type === 'lift' ? goal.start : 0;
  return list.map((w) => {
    if (goal.type === 'lift') value = Math.max(value, ...setsOf(w, goal.exerciseId).map((s) => s.kg ?? 0));
    else value += goal.type === 'sessions' ? 1 : workoutVolume(w);
    return { date: dayKey(w.startedAt), value };
  });
}

const startOf = (g: Goal) => (g.type === 'lift' || g.type === 'bodyweight' ? g.start : 0);
/** Pas « lisible » entre deux étapes : un disque, une séance, une centaine de kilos. */
const grain = (g: Goal) => (g.type === 'lift' ? 2.5 : g.type === 'bodyweight' ? 0.5 : g.type === 'sessions' ? 1 : 100);

function stepValues(goal: Goal): number[] {
  const from = startOf(goal);
  const span = goal.target - from;
  const unit = grain(goal);
  const count = Math.max(1, Math.min(5, Math.floor(Math.abs(span) / unit)));
  const values = Array.from({ length: count }, (_, i) =>
    i === count - 1 ? goal.target : from + Math.round((span * (i + 1)) / count / unit) * unit,
  );
  return [...new Set(values)];
}

/**
 * Découpe l'objectif en étapes datées. Les étapes restantes sont toujours réparties entre
 * aujourd'hui et l'échéance : manquer des séances ou aller plus vite déplace les dates.
 */
export function goalPath(goal: Goal, workouts: Workout[], weights: BodyWeight[], pauses: Pause[], now: number): GoalPath {
  const today = dayKey(now);
  const from = startOf(goal);
  const span = goal.target - from;
  const dir = Math.sign(span) || 1;
  const points = track(goal, workouts, weights);
  const current = points.at(-1)?.value ?? from;
  const created = dayKey(goal.createdAt);
  const deadline = goal.deadline && shiftDeadline(goal.deadline, created, pauses, today);
  const reached = (v: number) => points.find((p) => (p.value - v) * dir >= -1e-9)?.date ?? null;
  const total = deadline ? Math.max(1, daysBetween(created, deadline)) : 0;
  const left = deadline ? Math.max(0, daysBetween(today, deadline)) : 0;
  const rest = (goal.target - current) * dir;

  let shift = 0;
  let seen = false;
  const values = stepValues(goal);
  // Un poids qui remonte défait une étape : c'est la valeur du jour qui compte, pas un creux passé.
  const isDone = (v: number) => (current - v) * dir >= -1e-9;
  const steps = values.map((value): PathStep => {
    if (isDone(value)) return { value, done: true, date: reached(value) };
    if (!deadline) return { value, done: false, date: null };
    const date = addDays(today, Math.round((left * ((value - current) * dir)) / rest));
    if (!seen) {
      seen = true;
      const planned = addDays(created, Math.round((total * (value - from)) / span));
      shift = daysBetween(planned, date);
    }
    return { value, done: false, date };
  });

  // Rythme réel : il faut au moins deux semaines de recul pour en tirer une date.
  const elapsed = daysBetween(created, today);
  const gained = (current - from) * dir;
  let likely: string | null = null;
  if (deadline && rest > 0 && elapsed >= 14 && gained > 0) {
    const days = Math.ceil((rest / gained) * elapsed);
    if (days > left * 1.2 + 7 && days < 3650) likely = addDays(today, days);
  }
  return { steps, shift, deadline, likely };
}
