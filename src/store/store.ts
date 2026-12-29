import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { getExercise } from '@/data/catalog';
import type { Look } from '@/data/avatar';
import { OBJECTIVES, type Program } from '@/data/programs';
import { setLanguage } from '@/i18n';
import { purchaseId, readLook, unpaid, type ToPay } from '@/lib/avatar';
import { mergeBackup, savedKeys, withoutSaved, type Backup } from '@/lib/backup';
import { currentPlan, withPlan } from '@/lib/daily';
import { addDays, dayKey, dayStart } from '@/lib/format';
import type { StepDone } from '@/lib/firsts';
import { newId } from '@/lib/id';
import { isEndurance, sideMeasure } from '@/lib/measures';
import { adapt } from '@/lib/mood';
import { activeTweak, FIXES, referenceWorkouts, variantOf } from '@/lib/plateau';
import { accessories, prescription } from '@/lib/season';
import type {
  ActiveWorkout, Bet, BodyWeight, Bonus, Check, DayPlan, DaySlot, Evening, FoodSettings, GhostPick, Goal, HealthDay, Intake, Meal, Pause, Photo, Portrait,
  Purchase, RestDay, RestKind, Routine, Season, SetEntry, Settings, Supplement, TimeOfDay, TrainingDay, Tweak, TweakKind, Waist, Workout,
  WorkoutExercise,
} from '@/lib/types';
import { bestOf, finishWorkout, isFilled, lastPerformance, roundKg, weekStart } from '@/lib/workout';

/** `hash` résume le contenu, `keys` nomme ce qui est à l'abri en ligne. */
export type BackupMark = { version: number; hash: string; keys: string[] };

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
  /** Conditions acceptées, et par quel compte : `null` tant que la connexion n'est pas faite. `sent` : l'accord est noté en ligne. */
  terms: { version: string; at: number; account: string | null; sent: boolean } | null;
  /** Dernière sauvegarde échangée avec ce compte, `null` si aucune. */
  backup: BackupMark | null;
  /** Avatar choisi, `null` tant qu'il n'est pas créé. */
  look: Look | null;
  /** Avatar activé. Sinon, la photo de profil le remplace. */
  avatarOn: boolean;
  portrait: Portrait | null;
  /** Visible par tous, ou par les amis seulement. Une photo de soi est d'abord réservée aux amis. */
  lookPublic: boolean;
  portraitPublic: boolean;
  /** Avatar, photo ou visibilité à envoyer sur le compte. */
  faceDirty: boolean;
  /** Compte tout juste rattaché : l'avatar déjà en ligne passe avant celui créé à la première ouverture. */
  faceFirst: boolean;

  // La suite reste sur le téléphone, sauf ce que `src/lib/backup.ts` sauvegarde sur le compte.
  checks: Check[];
  pauses: Pause[];
  seasons: Season[];
  tweaks: Tweak[];
  steps: StepDone[];
  rests: RestDay[];
  purchases: Purchase[];
  bets: Bet[];
  bonuses: Bonus[];
  /** Habitudes d'entraînement, et heures choisies pour un jour précis. */
  schedule: TrainingDay[];
  slots: DaySlot[];
  /** Défis du jour adaptés, jour par jour. */
  plans: DayPlan[];
  /** Objectif montré à la cordée : un objectif local, ou la régularité (`semaine`). */
  ropeGoal: string | null;
  /** Dernière fois que le message d'invitation a été partagé. */
  invitedAt: number | null;
  /** Ouvertures de l'app, et dernière fois que la fenêtre de notation a été demandée. */
  opens: number;
  reviewAskedAt: number | null;
  food: FoodSettings;
  meals: Meal[];
  favoriteMeals: string[];
  supplements: Supplement[];
  intakes: Intake[];
  waists: Waist[];
  evenings: Evening[];
  photos: Photo[];
  health: HealthDay[];
  healthLinked: boolean;
};

const initial: State = {
  ready: false,
  settings: { theme: 'auto', language: 'auto', onboarded: false, objective: 'muscle', weeklyTarget: 3, weeklyTargets: [], reminders: true, morning: { hour: 8, minute: 0 }, eveningReminder: true, weeklyReview: true, inviteReminder: true, reviewPrompt: true, barKg: 20, plates: 'or' },
  workouts: [], active: null, routines: [], goals: [], weights: [], favorites: [], synced: [], deleted: [], account: null, terms: null, backup: null, look: null, avatarOn: true, portrait: null, lookPublic: true, portraitPublic: false, faceDirty: false, faceFirst: false,
  checks: [], pauses: [], seasons: [], tweaks: [], steps: [], rests: [], purchases: [], bets: [], bonuses: [], plans: [], schedule: [], slots: [], ropeGoal: null, invitedAt: null, opens: 0, reviewAskedAt: null,
  food: { proteinGoal: null, showKcal: false }, meals: [], favoriteMeals: [], supplements: [], intakes: [],
  waists: [], evenings: [], photos: [], health: [], healthLinked: false,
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
  setLanguage(state.settings.language);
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
  // Avant le bilan du matin, le rappel de séance était coupé d'office : il suit maintenant le réglage par défaut.
  if (saved.settings && !('morning' in saved.settings)) saved.settings = { ...(saved.settings as Settings), reminders: initial.settings.reminders };
  const workouts = newestFirst(rows.flatMap(([, v]) => (v ? [JSON.parse(v) as Workout] : [])));
  state = { ...initial, ...saved, settings: { ...initial.settings, ...saved.settings }, look: readLook(saved.look), workouts, ready: true };
  setLanguage(state.settings.language);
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

/** Enregistre les jours d'entraînement. L'objectif de la semaine les suit. */
export function saveSchedule(schedule: TrainingDay[]) {
  set({ schedule });
  if (schedule.length) setWeeklyTarget(Math.min(6, schedule.length));
}
/** Heure de la séance du jour, ou `null` pour la retirer aujourd'hui. */
export function setSlot(time: TimeOfDay | null) {
  const date = dayKey(Date.now());
  set({ slots: [...state.slots.filter((s) => s.date > date), { date, time }] });
}

export const toggleFavorite = (id: string) =>
  set({
    favorites: state.favorites.includes(id) ? state.favorites.filter((f) => f !== id) : [...state.favorites, id],
  });

// ---------------------------------------------------------------- Séance en cours

const emptySet = (from?: Partial<SetEntry>): SetEntry => ({
  kind: 'work', kg: null, reps: null, seconds: null, ...from, id: newId(), done: false,
});

/** Prépare un exercice en reprenant les charges de la dernière fois, ou celles du changement en cours. */
function prepare(wantedId: string, sets: number, reps: number, restSec: number): WorkoutExercise {
  const now = Date.now();
  const tweak = activeTweak(state.tweaks, wantedId, now);
  const exerciseId = tweak?.kind === 'variante' && tweak.swap ? tweak.swap : wantedId;
  const mode = getExercise(exerciseId)?.mode ?? 'reps';
  const side = sideMeasure(exerciseId, mode);
  const known = referenceWorkouts(state.workouts, state.tweaks, exerciseId);
  const last = lastPerformance(known, exerciseId);
  if (tweak?.kind === 'souffle') sets = Math.max(1, Math.ceil(sets / 2));
  const light = tweak?.kind === 'leger' && mode === 'reps';
  return {
    id: newId(), exerciseId, mode, restSec,
    sets: Array.from({ length: sets }, (_, i) => {
      const prev = last?.[Math.min(i, last.length - 1)];
      return emptySet({
        kg: side !== 'kg' ? null : light && prev?.kg ? roundKg(prev.kg * 0.8) : (prev?.kg ?? null),
        setting: prev?.setting ?? null,
        reps: mode === 'reps' ? (light ? 12 : reps) : null,
        seconds: mode === 'time' ? (prev?.seconds ?? null) : null,
      });
    }),
  };
}

function start(title: string, exercises: WorkoutExercise[], extra: Pick<ActiveWorkout, 'eased' | 'free'> = {}) {
  set({
    active: { id: newId(), title, startedAt: Date.now(), exercises, rest: null, stopwatch: null, marks: [], ...extra },
  });
}

export const startEmpty = () => start('Séance libre', [], { free: true });

export function startProgram(p: Program) {
  const o = OBJECTIVES[state.settings.objective];
  start(p.name, p.exerciseIds.map((id) => prepare(id, o.sets, o.reps, o.restSec)));
}

export const startRoutine = (r: Routine) =>
  start(r.name, r.exercises.map((e) => prepare(e.exerciseId, e.sets, e.reps, e.restSec)));

/** Séance de retour : trois exercices de la dernière séance, 3 séries à 90 % des charges. */
export function startComeback() {
  const last = state.workouts.find((w) => w.exercises.length);
  if (!last) return startEmpty();
  const { restSec, reps } = OBJECTIVES[state.settings.objective];
  const ids = [...new Set(last.exercises.map((e) => e.exerciseId))].slice(0, 3);
  start('Séance de retour', ids.map((id) => {
    const e = prepare(id, 3, reps, restSec);
    return { ...e, sets: e.sets.map((s) => ({ ...s, kg: s.kg && roundKg(s.kg * 0.9) })) };
  }), { eased: true });
}

/** Séance de la semaine d'une saison : l'exercice principal prescrit, puis deux exercices voisins. */
export function startSeason(s: Season, week: number) {
  const max = Math.max(s.startKg, bestOf(state.workouts.filter((w) => w.startedAt >= s.start), s.exerciseId).e1rm);
  const p = prescription(week, max);
  const o = OBJECTIVES[state.settings.objective];
  const main: WorkoutExercise = {
    id: newId(), exerciseId: s.exerciseId, mode: 'reps', restSec: p.restSec,
    sets: [
      ...(p.kg > 30 ? [emptySet({ kind: 'warmup', kg: roundKg(p.kg * 0.5), reps: 8 })] : []),
      ...(week === 12 ? [emptySet({ kind: 'warmup', kg: roundKg(p.kg * 0.8), reps: 2 })] : []),
      ...Array.from({ length: p.sets }, () => emptySet({ kg: p.kg, reps: p.reps })),
    ],
  };
  start(`Saison, semaine ${week}`, [main, ...accessories(s.exerciseId).map((id) => prepare(id, 3, o.reps, o.restSec))]);
}

/** Lance une séance avec un seul exercice, aux charges données. */
export function startSingle(title: string, exerciseId: string, sets: number, reps: number, kg: number) {
  const { restSec } = OBJECTIVES[state.settings.objective];
  const e = prepare(exerciseId, sets, reps, restSec);
  start(title, [{ ...e, sets: e.sets.map((s) => ({ ...s, kg, reps })) }]);
}

export const setGhost = (ghost: GhostPick | null) => patchActive(() => ({ ghost }));

/** Garde les défis de `date` tels qu'ils sont avant ce qui va être enregistré. */
const keepPlan = (date: string) => ({ plans: withPlan(state.plans, currentPlan(state, date)) });

/** Enregistre la météo du corps et, si demandé, adapte la séance en cours. Renvoie les exercices mis de côté. */
export function saveCheck(check: Check, apply: boolean): string[] {
  const checks = [...state.checks.filter((c) => c.date !== check.date), check];
  // La météo du jour change les défis, sauf si la journée est déjà entamée.
  set({ checks, plans: withPlan(state.plans, currentPlan({ ...state, checks }, check.date)) });
  if (!apply || !state.active) return [];
  const { exercises, aside } = adapt(state.active, check);
  set({ active: { ...state.active, exercises, eased: true } });
  return aside;
}

const patchActive = (f: (a: ActiveWorkout) => Partial<ActiveWorkout>) => {
  if (state.active) set({ active: { ...state.active, ...f(state.active) } });
};

const patchExercise = (id: string, f: (e: WorkoutExercise) => WorkoutExercise) =>
  patchActive((a) => ({ exercises: a.exercises.map((e) => (e.id === id ? f(e) : e)) }));

export const renameActive = (title: string) => patchActive(() => ({ title }));

export function addExercises(ids: string[]) {
  const o = OBJECTIVES[state.settings.objective];
  patchActive((a) => ({
    exercises: [...a.exercises, ...ids.map((id) => prepare(id, isEndurance(id) ? 1 : o.sets, o.reps, isEndurance(id) ? 0 : o.restSec))],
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
    return { ...e, sets: [...e.sets, emptySet(last && { kg: last.kg, reps: last.reps, seconds: last.seconds, setting: last.setting })] };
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
  patchActive((a) => ({ marks: [...(a.marks ?? []), { at: Date.now(), sec: e.mode === 'time' ? (s.seconds ?? 0) : 0 }] }));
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

/**
 * Termine la séance. Renvoie son identifiant, ou `null` si aucune série n'a été validée.
 * `minutes` remplace la durée du chrono quand la personne l'a corrigée.
 */
export function finishActive(minutes: number | null = null): string | null {
  const now = Date.now();
  const done = state.active && finishWorkout(state.active, now);
  if (!done) return null;
  if (minutes) {
    const ms = minutes * 60000;
    // Séance notée après coup : elle a commencé plus tôt, mais le même jour et après la séance précédente.
    const floor = Math.max(dayStart(dayKey(done.startedAt)), state.workouts[0]?.endedAt ?? 0);
    done.startedAt = Math.min(done.startedAt, Math.max(floor, now - ms));
    done.endedAt = done.startedAt + ms;
  }
  set({ ...keepPlan(dayKey(done.startedAt)), active: null, workouts: newestFirst([done, ...state.workouts]) });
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
  const fresh = remote.filter((w) => Array.isArray(w.exercises) && !known.has(w.id) && !state.deleted.includes(w.id));
  set({
    workouts: fresh.length ? newestFirst([...fresh, ...state.workouts]) : state.workouts,
    synced: [...new Set([...state.synced, ...remote.map((w) => w.id)])],
  });
  if (fresh.length) void saveWorkouts(fresh);
}

export const markSynced = (ids: string[]) => set({ synced: [...new Set([...state.synced, ...ids])] });
export const clearDeleted = (ids: string[]) => set({ deleted: state.deleted.filter((d) => !ids.includes(d)) });
/** Après la suppression du compte : les séances locales redeviennent simplement locales. */
export const forgetAccount = () => set({ synced: [], deleted: [], account: null, terms: null, backup: null, ropeGoal: null, faceDirty: !!(state.look || state.portrait), faceFirst: false,
  portrait: state.portrait?.file ? { ...state.portrait, path: null } : null });

/**
 * Rattache le téléphone au compte connecté. Si une autre personne s'y connecte, les séances déjà
 * sauvegardées sur le compte précédent quittent le téléphone au lieu de passer sur le nouveau. Même règle pour les achats,
 * les programmes et les objectifs.
 */
export function attachAccount(id: string) {
  // Un accord donné juste avant de se connecter vaut pour ce compte, celui d'une autre personne non.
  const terms = state.terms && !state.terms.account ? { ...state.terms, account: id } : null;
  if (state.account === id) {
    if (terms) set({ terms });
    return;
  }
  const leaving = state.account ? state.synced : [];
  set({
    ...(state.account && state.backup ? withoutSaved(state, state.backup.keys) : null),
    account: id, synced: [], deleted: [], backup: null, ropeGoal: null,
    terms, faceDirty: !state.account && !!(state.look || state.portrait), faceFirst: !state.account,
    // L'avatar et la photo du compte précédent ne passent pas sur le nouveau.
    ...(state.account ? { look: null, avatarOn: true, portrait: null, lookPublic: true, portraitPublic: false } : null),
    workouts: leaving.length ? state.workouts.filter((w) => !leaving.includes(w.id)) : state.workouts,
  });
  if (leaving.length) void write(() => AsyncStorage.multiRemove(leaving.map((w) => WORKOUT + w)));
}

/** Accord donné sur cet écran, ou retrouvé en ligne (`sent`). */
export const acceptTerms = (version: string, account: string | null, sent = false) => set({ terms: { version, at: Date.now(), account, sent } });
export const termsSent = () => { if (state.terms) set({ terms: { ...state.terms, sent: true } }); };

/** Reprend ce que le compte a de plus récent. `mine` : ce téléphone a aussi des changements à envoyer, ils sont gardés. */
export const restoreBackup = (remote: Backup, mine: boolean) => set(mergeBackup(state, remote, { first: !state.backup, mine }));
export const markBackup = (version: number, hash: string, data: Backup) => set({ backup: { version, hash, keys: savedKeys(data) } });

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

export function logWaist(cm: number) {
  const date = dayKey(Date.now());
  set({ waists: [...state.waists.filter((w) => w.date !== date), { date, cm }].sort((a, b) => a.date.localeCompare(b.date)) });
}

// ---------------------------------------------------------------- Pause, saison, blocages, premières fois, repos

/** Une seule pause à la fois : en commencer une termine la précédente. */
export function startPause(to: string | null) {
  const from = dayKey(Date.now());
  endPause();
  set({ pauses: [...state.pauses, { id: newId(), from, to }] });
}
/** La pause se termine la veille : aujourd'hui compte à nouveau. */
export function endPause() {
  const today = dayKey(Date.now());
  set({
    pauses: state.pauses.flatMap((p) => {
      if (p.to !== null && p.to < today) return [p];
      return p.from < today ? [{ ...p, to: addDays(today, -1) }] : [];
    }),
  });
}

export const startSeasonPlan = (exerciseId: string, startKg: number) =>
  set({
    seasons: [
      ...state.seasons.map((s) => (s.endedAt ? s : { ...s, endedAt: Date.now() })),
      { id: newId(), exerciseId, start: weekStart(Date.now()), startKg, endedAt: null },
    ],
  });
export const endSeason = (id: string) =>
  set({ seasons: state.seasons.map((s) => (s.id === id ? { ...s, endedAt: s.endedAt ?? Date.now() } : s)) });

export function applyTweak(exerciseId: string, kind: TweakKind) {
  const from = Date.now();
  const tweak: Tweak = {
    exerciseId, kind, from, until: from + FIXES[kind].days * 86400000, swap: kind === 'variante' ? variantOf(exerciseId) : null,
  };
  set({ tweaks: [tweak, ...state.tweaks.filter((t) => t.exerciseId !== exerciseId || t.until <= from)] });
}
/** Arrête le changement en cours, en gardant la trace de ce qui a déjà été fait. */
export function stopTweak(exerciseId: string) {
  const now = Date.now();
  set({ tweaks: state.tweaks.map((t) => (t.exerciseId === exerciseId && t.until > now ? { ...t, until: now } : t)) });
}

export const toggleStep = (id: string) =>
  set({
    steps: state.steps.some((s) => s.id === id)
      ? state.steps.filter((s) => s.id !== id)
      : [...state.steps, { id, at: Date.now() }],
  });

export function logRest(kind: RestKind) {
  const date = dayKey(Date.now());
  set({ ...keepPlan(date), rests: [...state.rests.filter((r) => r.date !== date), { date, kind }] });
}

// ---------------------------------------------------------------- Jetons

export const buy = (item: string, price: number) =>
  set({ purchases: [...state.purchases, { id: newId(), item, price, at: Date.now() }] });
/** Un choix fait par la personne passe toujours avant ce qui est en ligne. */
const faceChanged = { faceDirty: true, faceFirst: false };
/** Rien à reprendre en ligne : l'avatar de ce téléphone peut partir. */
export const keepFace = () => set({ faceFirst: false });
/** Enregistre l'avatar et achète d'un coup les articles essayés. */
export function saveLook(look: Look, toPay: ToPay[]) {
  set({
    look, avatarOn: true, ...faceChanged,
    purchases: [...state.purchases, ...toPay.map(({ slot, item }) => ({ id: newId(), item: purchaseId(slot, item.id), price: item.price, at: Date.now() }))],
  });
}
export const setAvatarOn = (avatarOn: boolean) => set({ avatarOn, ...faceChanged });
/** Nouvelle photo de profil gardée sur le téléphone, ou `null` pour la retirer. */
export const setPortrait = (file: string | null) =>
  set(file ? { portrait: { file, path: null }, avatarOn: false, ...faceChanged } : { portrait: null, ...faceChanged });
/** Sans effet si la photo a encore changé pendant l'envoi. */
export const portraitSent = (file: string, path: string) => {
  if (state.portrait?.file === file) set({ portrait: { file, path } });
};
/** Ce qui est montré : l'avatar s'il est activé et créé, sinon la photo. */
export const shownKind = (s: Pick<State, 'avatarOn' | 'look' | 'portrait'>) =>
  s.avatarOn && s.look ? 'avatar' : s.portrait ? 'photo' : null;
/** Change la visibilité de ce qui est montré. */
export const setFacePublic = (open: boolean) =>
  set({ ...(shownKind(state) === 'photo' ? { portraitPublic: open } : { lookPublic: open }), ...faceChanged });

export type OnlineFace = { kind: 'avatar' | 'photo'; look: Look | null; photo: string | null; is_public: boolean };
/** Avatar et photo retrouvés sur le compte. Ce que porte l'avatar a déjà été payé, peut-être sur un autre téléphone. */
export function restoreFace(f: OnlineFace) {
  const photo = f.kind === 'photo';
  set({
    look: f.look, avatarOn: !photo, faceDirty: false, faceFirst: false, ...(photo ? { portraitPublic: f.is_public } : { lookPublic: f.is_public }),
    portrait: !f.photo ? null : state.portrait?.path === f.photo ? state.portrait : { file: null, path: f.photo },
    purchases: [...state.purchases, ...(f.look ? unpaid(f.look, state.purchases) : []).map(({ slot, item }) => ({ id: newId(), item: purchaseId(slot, item.id), price: 0, at: Date.now() }))],
  });
}
type FaceState = Pick<State, 'look' | 'avatarOn' | 'portrait' | 'lookPublic' | 'portraitPublic'>;
export const sameFace = (a: FaceState, b: FaceState) =>
  a.look === b.look && a.avatarOn === b.avatarOn && a.portrait === b.portrait && a.lookPublic === b.lookPublic && a.portraitPublic === b.portraitPublic;
/** Sans effet si quelque chose a encore changé pendant l'envoi. */
export const markFaceSent = (sent: FaceState) => {
  if (sameFace(sent, state)) set({ faceDirty: false });
};
/** Sans effet si ce bonus a déjà été reçu. */
export function addBonus(id: string, coins: number) {
  if (!state.bonuses.some((b) => b.id === id)) set({ bonuses: [...state.bonuses, { id, coins, at: Date.now() }] });
}
export const markInvited = () => set({ invitedAt: Date.now() });
export const countOpen = () => set({ opens: state.opens + 1 });
export const setReviewAsked = (reviewAskedAt: number | null) => set({ reviewAskedAt });
export const setRopeGoal = (ropeGoal: string | null) => set({ ropeGoal });
export const addBet = (amount: number, target: number, deadline: string) =>
  set({ bets: [...state.bets, { id: newId(), amount, target, at: Date.now(), deadline }] });

// ---------------------------------------------------------------- Repas, compléments, soirée

export const updateFood = (patch: Partial<FoodSettings>) => set({ food: { ...state.food, ...patch } });
export const addMeal = (m: Pick<Meal, 'name' | 'protein' | 'kcal'>) =>
  set({ meals: [...state.meals, { ...m, id: newId(), at: Date.now(), date: dayKey(Date.now()) }] });
export const deleteMeal = (id: string) => set({ meals: state.meals.filter((m) => m.id !== id) });
export const toggleFavoriteMeal = (name: string) =>
  set({
    favoriteMeals: state.favoriteMeals.includes(name)
      ? state.favoriteMeals.filter((n) => n !== name)
      : [...state.favoriteMeals, name],
  });

export const saveSupplement = (x: Supplement) =>
  set({
    supplements: state.supplements.some((s) => s.id === x.id)
      ? state.supplements.map((s) => (s.id === x.id ? x : s))
      : [...state.supplements, x],
  });
export const deleteSupplement = (id: string) =>
  set({
    supplements: state.supplements.filter((s) => s.id !== id),
    intakes: state.intakes.filter((i) => i.supplementId !== id),
  });
/** Coche ou décoche la prise du jour ; le pot suit. */
export function toggleIntake(id: string) {
  const date = dayKey(Date.now());
  const taken = state.intakes.some((i) => i.supplementId === id && i.date === date);
  set({
    intakes: taken
      ? state.intakes.filter((i) => i.supplementId !== id || i.date !== date)
      : [...state.intakes, { supplementId: id, date, at: Date.now() }],
    supplements: state.supplements.map((s) =>
      s.id === id && s.stock !== null ? { ...s, stock: Math.max(0, s.stock + (taken ? 1 : -1)) } : s,
    ),
  });
}

export function saveEvening(note: string) {
  const date = dayKey(Date.now());
  set({ ...keepPlan(date), evenings: [...state.evenings.filter((e) => e.date !== date), { date, note: note.trim() }] });
}

// ---------------------------------------------------------------- Photos, santé

export const addPhoto = (p: Photo) => set({ photos: [...state.photos, p] });
export const removePhoto = (id: string) => set({ photos: state.photos.filter((p) => p.id !== id) });

export function saveHealth(days: HealthDay[]) {
  const fresh = new Set(days.map((d) => d.date));
  set({ health: [...state.health.filter((d) => !fresh.has(d.date)), ...days].sort((a, b) => a.date.localeCompare(b.date)).slice(-120) });
}
export const setHealthLinked = (healthLinked: boolean) => set(healthLinked ? { healthLinked } : { healthLinked, health: [] });
