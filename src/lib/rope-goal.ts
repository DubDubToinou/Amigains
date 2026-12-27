import { getState } from '@/store/store';

import { getAuth } from './auth';
import { isSession } from './game';
import { goalProgress } from './goals';
import { supabase } from './supabase';
import { targetFor } from './targets';
import { updateRope } from './together';
import type { Goal } from './types';
import { previousWeek, weekStart } from './workout';

type Source = Pick<ReturnType<typeof getState>, 'goals' | 'workouts' | 'weights' | 'pauses' | 'settings'>;

/** Avancée de 0 à 100. La régularité se mesure sur les quatre dernières semaines. */
export function ropeProgress(goalId: string, s: Source, now: number): number {
  const goal: Goal | undefined = s.goals.find((g) => g.id === goalId);
  if (goal) return Math.round(Math.min(1, Math.max(0, goalProgress(goal, s.workouts, s.weights, now, s.pauses).ratio)) * 100);
  let [done, wanted] = [0, 0];
  for (let i = 0, k = weekStart(now); i < 4; i++, k = previousWeek(k)) {
    const target = targetFor(s.settings, k);
    wanted += target;
    done += Math.min(target, s.workouts.filter((w) => weekStart(w.startedAt) === k && isSession(w)).length);
  }
  return wanted ? Math.round((done / wanted) * 100) : 0;
}

/** Met à jour mon avancée dans la cordée. Seul le pourcentage part. */
export async function pushRopeProgress() {
  const { ropeGoal, ...s } = getState();
  const me = getAuth().session?.user.id;
  if (!supabase || !me || !ropeGoal || !s.ready) return;
  await updateRope(me, { progress: ropeProgress(ropeGoal, s, Date.now()) });
}
