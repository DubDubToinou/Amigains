import { newId } from '@/lib/id';
import type { Workout, WorkoutExercise } from '@/lib/types';

/** Séries écrites [kg, répétitions]. */
export const ex = (exerciseId: string, sets: [number | null, number][]): WorkoutExercise => ({
  id: newId(), exerciseId, mode: 'reps', restSec: 90,
  sets: sets.map(([kg, reps]) => ({ id: newId(), kind: 'work', kg, reps, seconds: null, done: true })),
});

export const workout = (at: Date, exercises: WorkoutExercise[], minutes = 45): Workout => ({
  id: newId(), title: 'Test', startedAt: at.getTime(), endedAt: at.getTime() + minutes * 60000, exercises,
});

export const three = (id = '25', kg = 60): WorkoutExercise => ex(id, [[kg, 10], [kg, 10], [kg, 10]]);
