export type Objective = 'muscle' | 'force' | 'poids' | 'forme';

export type SetEntry = {
  id: string;
  kind: 'warmup' | 'work';
  kg: number | null;
  reps: number | null;
  seconds: number | null;
  done: boolean;
};

export type WorkoutExercise = {
  id: string;
  exerciseId: string;
  mode: 'reps' | 'time';
  restSec: number;
  sets: SetEntry[];
};

export type Workout = {
  id: string;
  title: string;
  startedAt: number;
  endedAt: number;
  exercises: WorkoutExercise[];
};

export type ActiveWorkout = Omit<Workout, 'endedAt'> & {
  rest: { endsAt: number; totalSec: number } | null;
  /** Chronomètre en cours sur une série mesurée en temps. */
  stopwatch: { setId: string; startedAt: number } | null;
};

export type Routine = {
  id: string;
  name: string;
  exercises: { exerciseId: string; sets: number; reps: number; restSec: number }[];
};

export type Goal = {
  id: string;
  createdAt: number;
  /** Date limite au format AAAA-MM-JJ. */
  deadline: string | null;
} & (
  | { type: 'lift'; exerciseId: string; target: number; start: number }
  | { type: 'sessions'; target: number }
  | { type: 'volume'; target: number }
  | { type: 'bodyweight'; target: number; start: number }
);

export type BodyWeight = { date: string; kg: number };

export type Settings = {
  onboarded: boolean;
  objective: Objective;
  weeklyTarget: number;
  /** Objectifs successifs, du plus ancien au plus récent : changer d'objectif ne réécrit pas le passé. */
  weeklyTargets: { from: number; target: number }[];
  /** Rappel quand aucune séance n'a eu lieu depuis deux jours. */
  reminders: boolean;
  barKg: number;
};
