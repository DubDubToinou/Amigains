import { dayKey } from './format';
import type { BodyWeight, Goal, Workout } from './types';
import { bestOf, workoutVolume } from './workout';

export type GoalProgress = { current: number; ratio: number; reached: boolean; late: boolean };

export function goalProgress(goal: Goal, workouts: Workout[], weights: BodyWeight[], now: number): GoalProgress {
  // Une séance commencée avant la création de l'objectif ne compte pas, sauf pour les charges,
  // où l'on part du meilleur poids déjà soulevé.
  const inWindow = workouts.filter(
    (w) => w.startedAt >= goal.createdAt && (!goal.deadline || dayKey(w.startedAt) <= goal.deadline),
  );
  let current = 0;
  let ratio = 0;
  switch (goal.type) {
    case 'sessions':
      current = inWindow.length;
      ratio = current / goal.target;
      break;
    case 'volume':
      current = inWindow.reduce((n, w) => n + workoutVolume(w), 0);
      ratio = current / goal.target;
      break;
    case 'lift':
      current = Math.max(goal.start, bestOf(inWindow, goal.exerciseId).kg);
      ratio = goal.target > goal.start ? (current - goal.start) / (goal.target - goal.start) : 1;
      break;
    case 'bodyweight': {
      const since = dayKey(goal.createdAt);
      const last = weights
        .filter((b) => b.date >= since && (!goal.deadline || b.date <= goal.deadline))
        .sort((a, b) => a.date.localeCompare(b.date))
        .at(-1);
      current = last?.kg ?? goal.start;
      const span = goal.target - goal.start;
      ratio = span === 0 ? 1 : (current - goal.start) / span;
      break;
    }
  }
  const reached = ratio >= 1 - 1e-9;
  return {
    current,
    ratio: Math.min(1, Math.max(0, ratio)),
    reached,
    late: !reached && !!goal.deadline && dayKey(now) > goal.deadline,
  };
}
