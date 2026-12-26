import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { getExercise } from '@/data/catalog';
import { OBJECTIVES, type Program } from '@/data/programs';
import { dayKey } from '@/lib/format';
import { newId } from '@/lib/id';
import type {
  ActiveWorkout, BodyWeight, Goal, Routine, SetEntry, Settings, Workout, WorkoutExercise,
} from '@/lib/types';
import { finishWorkout, isFilled, lastPerformance, weekStart } from '@/lib/workout';

export type State = {
  ready: boolean;
  settings: Settings;
  /** Du plus récent au plus ancien. */
  workouts: Workout[];
  active: ActiveWorkout | null;
  routines: Routine[];
  goals: Goal[];
  weights: BodyWeight[];
  favorites: string[];
  /** Séances déjà envoyées sur le compte, et suppressions encore à transmettre. */
  synced: string[];
  deleted: string[];
  /** Compte auquel se rapportent `synced` et `deleted`. */
  account: string | null;
};

const initial: State = {
  ready: false,
  settings: { onboarded: false, objective: 'muscle', weeklyTarget: 3, weeklyTargets: [], reminders: false, barKg: 20 },
  workouts: [], active: null, routines: [], goals: [], weights: [], favorites: [], synced: [], deleted: [], account: null,
};

let state = initial;
const listeners = new Set<() => void>();

const CORE = 'sc:core';
const WORKOUT = 'sc:workout:';

/** Les écritures passent l'une après l'autre, pour que la dernière gagne toujours. */
let writes: Promise<unknown> = Promise.resolve();
const write = (job: () => Promise<unknown>) => {
  writes = writes.then(job).catch((e) => console.warn('Enregistrement local impossible', e));
  return writes;
};

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
  if (!state.ready) return;
  // Les séances ont chacune leur clé : Android limite la taille d'une entrée.
  const { ready: _r, workouts: _w, ...core } = state;
  const json = JSON.stringify(core);
  void write(() => AsyncStorage.setItem(CORE, json));
}

const saveWorkouts = (list: Workout[]) =>
  write(() => AsyncStorage.multiSet(list.map((w) => [WORKOUT + w.id, JSON.stringify(w)])));

export const getState = () => state;
export const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const flush = () => writes;

export function useStore<T>(selector: (s: State) => T): T {
  return useSyncExternalStore(subscribe, () => selector(state), () => selector(state));
}

const newestFirst = (list: Workout[]) => [...list].sort((a, b) => b.startedAt - a.startedAt);

export async function loadStore() {
  if (state.ready) return;
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(WORKOUT));
  const [core, rows] = await Promise.all([AsyncStorage.getItem(CORE), AsyncStorage.multiGet(keys)]);
  const saved = core ? (JSON.parse(core) as Partial<State>) : {};
  const workouts = newestFirst(rows.flatMap(([, v]) => (v ? [JSON.parse(v) as Workout] : [])));
  state = { ...initial, ...saved, settings: { ...initial.settings, ...saved.settings }, workouts, ready: true };
  listeners.forEach((l) => l());
}

export async function eraseAll() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('sc:'));
  await write(() => AsyncStorage.multiRemove(keys));
  set({ ...initial, ready: true });
}

export const updateSettings = (patch: Partial<Settings>) => set({ settings: { ...state.settings, ...patch } });

/** Le nouvel objectif vaut à partir de la semaine en cours. */
export function setWeeklyTarget(target: number) {
  const from = weekStart(Date.now());
  const { weeklyTargets, weeklyTarget } = state.settings;
  const past = weeklyTargets.length ? weeklyTargets.filter((t) => t.from < from) : [{ from: 0, target: weeklyTarget }];
  updateSettings({ weeklyTarget: target, weeklyTargets: [...past, { from, target }] });
}

export const toggleFavorite = (id: string) =>
  set({
    favorites: state.favorites.includes(id) ? state.favorites.filter((f) => f !== id) : [...state.favorites, id],
  });

// ---------------------------------------------------------------- Séance en cours

const emptySet = (from?: Partial<SetEntry>): SetEntry => ({
  kind: 'work', kg: null, reps: null, seconds: null, ...from, id: newId(), done: false,
});

/** Prépare un exercice en reprenant les charges de la dernière fois. */
function prepare(exerciseId: string, sets: number, reps: number, restSec: number): WorkoutExercise {
  const mode = getExercise(exerciseId)?.mode ?? 'reps';
  const last = lastPerformance(state.workouts, exerciseId);
  return {
    id: newId(), exerciseId, mode, restSec,
    sets: Array.from({ length: sets }, (_, i) => {
      const prev = last?.[Math.min(i, last.length - 1)];
      return emptySet({
        kg: prev?.kg ?? null,
        reps: mode === 'reps' ? reps : null,
        seconds: mode === 'time' ? (prev?.seconds ?? null) : null,
      });
    }),
  };
}

function start(title: string, exercises: WorkoutExercise[]) {
  set({ active: { id: newId(), title, startedAt: Date.now(), exercises, rest: null, stopwatch: null } });
}

export const startEmpty = () => start('Séance libre', []);

export function startProgram(p: Program) {
  const o = OBJECTIVES[state.settings.objective];
  start(p.name, p.exerciseIds.map((id) => prepare(id, o.sets, o.reps, o.restSec)));
}

export const startRoutine = (r: Routine) =>
  start(r.name, r.exercises.map((e) => prepare(e.exerciseId, e.sets, e.reps, e.restSec)));

const patchActive = (f: (a: ActiveWorkout) => Partial<ActiveWorkout>) => {
  if (state.active) set({ active: { ...state.active, ...f(state.active) } });
};

const patchExercise = (id: string, f: (e: WorkoutExercise) => WorkoutExercise) =>
  patchActive((a) => ({ exercises: a.exercises.map((e) => (e.id === id ? f(e) : e)) }));

export const renameActive = (title: string) => patchActive(() => ({ title }));

export function addExercises(ids: string[]) {
  const o = OBJECTIVES[state.settings.objective];
  patchActive((a) => ({
    exercises: [...a.exercises, ...ids.map((id) => prepare(id, o.sets, o.reps, o.restSec))],
  }));
}

export const removeExercise = (id: string) =>
  patchActive((a) => ({ exercises: a.exercises.filter((e) => e.id !== id) }));

export const moveExercise = (id: string, delta: -1 | 1) =>
  patchActive((a) => {
    const i = a.exercises.findIndex((e) => e.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= a.exercises.length) return {};
    const exercises = [...a.exercises];
    [exercises[i], exercises[j]] = [exercises[j], exercises[i]];
    return { exercises };
  });

export const setRestSec = (id: string, restSec: number) =>
  patchExercise(id, (e) => ({ ...e, restSec: Math.min(600, Math.max(0, restSec)) }));

export const toggleMode = (id: string) =>
  patchExercise(id, (e) => ({ ...e, mode: e.mode === 'reps' ? 'time' : 'reps' }));

export const addSet = (id: string) =>
  patchExercise(id, (e) => {
    const last = e.sets.at(-1);
    return { ...e, sets: [...e.sets, emptySet(last && { kg: last.kg, reps: last.reps, seconds: last.seconds })] };
  });

export const removeSet = (id: string, setId: string) =>
  patchExercise(id, (e) => ({ ...e, sets: e.sets.filter((s) => s.id !== setId) }));

export const updateSet = (id: string, setId: string, patch: Partial<SetEntry>) =>
  patchExercise(id, (e) => ({ ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) }));

/** Valide ou annule une série. Renvoie la durée du repos lancé, `null` s'il n'y en a pas. */
export function toggleSet(id: string, setId: string): { ok: boolean; restSec: number | null } {
  const e = state.active?.exercises.find((x) => x.id === id);
  const s = e?.sets.find((x) => x.id === setId);
  if (!e || !s) return { ok: false, restSec: null };
  if (s.done) {
    updateSet(id, setId, { done: false });
    return { ok: true, restSec: null };
  }
  if (!isFilled(s, e.mode)) return { ok: false, restSec: null };
  updateSet(id, setId, { done: true });
  if (!e.restSec) return { ok: true, restSec: null };
  startRest(e.restSec);
  return { ok: true, restSec: e.restSec };
}

export const startRest = (sec: number) =>
  patchActive(() => ({ rest: { endsAt: Date.now() + sec * 1000, totalSec: sec } }));

export const adjustRest = (delta: number) =>
  patchActive((a) => {
    if (!a.rest) return {};
    const left = Math.max(0, (a.rest.endsAt - Date.now()) / 1000) + delta;
    if (left <= 0) return { rest: null };
    return { rest: { endsAt: Date.now() + left * 1000, totalSec: Math.max(a.rest.totalSec, left) } };
  });

export const stopRest = () => patchActive(() => ({ rest: null }));

export function toggleStopwatch(id: string, setId: string) {
  const running = state.active?.stopwatch;
  if (running?.setId === setId) {
    updateSet(id, setId, { seconds: Math.max(1, Math.round((Date.now() - running.startedAt) / 1000)) });
    patchActive(() => ({ stopwatch: null }));
  } else patchActive(() => ({ stopwatch: { setId, startedAt: Date.now() }, rest: null }));
}

/** Termine la séance. Renvoie son identifiant, ou `null` si aucune série n'a été validée. */
export function finishActive(): string | null {
  const done = state.active && finishWorkout(state.active, Date.now());
  if (!done) return null;
  set({ active: null, workouts: newestFirst([done, ...state.workouts]) });
  void saveWorkouts([done]);
  return done.id;
}

export const discardActive = () => set({ active: null });

export function deleteWorkout(id: string) {
  set({
    workouts: state.workouts.filter((w) => w.id !== id),
    synced: state.synced.filter((s) => s !== id),
    deleted: state.synced.includes(id) ? [...state.deleted, id] : state.deleted,
  });
  void write(() => AsyncStorage.removeItem(WORKOUT + id));
}

// ---------------------------------------------------------------- Synchronisation

export function mergeRemote(remote: Workout[]) {
  const known = new Set(state.workouts.map((w) => w.id));
  const fresh = remote.filter((w) => !known.has(w.id) && !state.deleted.includes(w.id));
  set({
    workouts: fresh.length ? newestFirst([...fresh, ...state.workouts]) : state.workouts,
    synced: [...new Set([...state.synced, ...remote.map((w) => w.id)])],
  });
  if (fresh.length) void saveWorkouts(fresh);
}

export const markSynced = (ids: string[]) => set({ synced: [...new Set([...state.synced, ...ids])] });
export const clearDeleted = (ids: string[]) => set({ deleted: state.deleted.filter((d) => !ids.includes(d)) });
/** Après la suppression du compte : les séances locales redeviennent simplement locales. */
export const forgetAccount = () => set({ synced: [], deleted: [], account: null });

/**
 * Rattache le téléphone au compte connecté. Si une autre personne s'y connecte, les séances déjà
 * sauvegardées sur le compte précédent quittent le téléphone au lieu de passer sur le nouveau.
 */
export function attachAccount(id: string) {
  if (state.account === id) return;
  const leaving = state.account ? state.synced : [];
  set({
    account: id, synced: [], deleted: [],
    workouts: leaving.length ? state.workouts.filter((w) => !leaving.includes(w.id)) : state.workouts,
  });
  if (leaving.length) void write(() => AsyncStorage.multiRemove(leaving.map((w) => WORKOUT + w)));
}

// ---------------------------------------------------------------- Programmes, objectifs, poids

export const saveRoutine = (r: Routine) =>
  set({
    routines: state.routines.some((x) => x.id === r.id)
      ? state.routines.map((x) => (x.id === r.id ? r : x))
      : [...state.routines, r],
  });
export const deleteRoutine = (id: string) => set({ routines: state.routines.filter((r) => r.id !== id) });

export const addGoal = (g: Goal) => set({ goals: [g, ...state.goals] });
export const deleteGoal = (id: string) => set({ goals: state.goals.filter((g) => g.id !== id) });

/** Une seule pesée par jour : la dernière saisie remplace la précédente. */
export function logWeight(kg: number) {
  const date = dayKey(Date.now());
  set({
    weights: [...state.weights.filter((w) => w.date !== date), { date, kg }].sort((a, b) =>
      a.date.localeCompare(b.date),
    ),
  });
}
