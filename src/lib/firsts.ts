import { TRACKS, type Step, type Track } from '@/data/firsts';

import type { BodyWeight, Workout } from './types';
import { bestOf } from './workout';

/** Étapes validées à la main : identifiant et date. */
export type StepDone = { id: string; at: number };

function proven(step: Step, workouts: Workout[], bodyKg: number | null): boolean {
  const p = step.proof;
  if (!p) return false;
  return p.exerciseIds.some((id) => {
    const b = bestOf(workouts, id);
    if (p.bodyweight) return !!bodyKg && b.kg >= bodyKg * p.bodyweight;
    return (!p.reps || b.reps >= p.reps) && (!p.seconds || b.seconds >= p.seconds);
  });
}

export type TrackState = { track: Track; done: boolean[]; next: number; finished: boolean };

/** Réussir une étape valide celles d'avant : qui fait une traction sait se suspendre. */
export function trackStates(workouts: Workout[], weights: BodyWeight[], manual: StepDone[]): TrackState[] {
  const bodyKg = weights.at(-1)?.kg ?? null;
  return TRACKS.map((track) => {
    let last = -1;
    track.steps.forEach((s, i) => {
      if (manual.some((m) => m.id === s.id) || proven(s, workouts, bodyKg)) last = i;
    });
    return { track, done: track.steps.map((_, i) => i <= last), next: last + 1, finished: last === track.steps.length - 1 };
  });
}
