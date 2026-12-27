import { doubtfulDuration } from '@/lib/duration';
import { routineItems, worthRoutine } from '@/lib/routine-from';
import type { ActiveWorkout } from '@/lib/types';
import * as store from '@/store/store';

import { ex, three, workout } from './helpers';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const MIN = 60000;
const T0 = new Date(2026, 11, 27, 18).getTime();
/** Séance de 9 séries validées aux minutes données. */
const session = (minutes: number[], sec = 0): ActiveWorkout => ({
  id: 'a', title: 'Séance libre', startedAt: T0, rest: null, stopwatch: null, exercises: [three('25'), three('314'), three('405')],
  marks: minutes.map((m) => ({ at: T0 + m * MIN, sec })),
});
const steady = [4, 8, 12, 16, 20, 24, 28, 32, 36];

describe('durée douteuse', () => {
  test('une séance normale ne pose aucune question', () => {
    expect(doubtfulDuration(session(steady), T0 + 45 * MIN)).toBeNull();
    expect(doubtfulDuration(session(steady), T0 + 65 * MIN)).toBeNull();
  });
  test('séance oubliée : on propose la fin de la dernière série', () => {
    expect(doubtfulDuration(session(steady), T0 + 240 * MIN)).toEqual({ minutes: 240, suggested: 41 });
  });
  test('un long trou au milieu est retiré', () => {
    expect(doubtfulDuration(session([5, 10, 100, 105, 110]), T0 + 115 * MIN)).toEqual({ minutes: 115, suggested: 30 });
  });
  test('un long cardio n’est pas un trou', () => {
    expect(doubtfulDuration(session([70], 65 * 60), T0 + 75 * MIN)).toBeNull();
  });
  test('tout cocher à la fin ne raccourcit pas la séance', () => {
    expect(doubtfulDuration(session([60, 60.1, 60.2, 60.3, 60.4]), T0 + 61 * MIN)).toBeNull();
  });
  test('séries notées après coup : durée estimée', () => {
    expect(doubtfulDuration(session(steady.map(() => 1)), T0 + 1.5 * MIN)).toEqual({ minutes: 2, suggested: 20 });
  });
  test('séance commencée avant la mise à jour, sans heure de validation', () => {
    const old = { ...session([]), marks: undefined };
    expect(doubtfulDuration(old, T0 + 90 * MIN)).toBeNull();
    expect(doubtfulDuration(old, T0 + 300 * MIN)).toEqual({ minutes: 300, suggested: 20 });
  });
});

describe('durée corrigée à l’enregistrement', () => {
  beforeAll(store.loadStore);
  beforeEach(async () => {
    jest.useFakeTimers({ now: T0, doNotFake: ['nextTick', 'setImmediate'] });
    await store.eraseAll();
    store.startEmpty();
    store.addExercises(['25']);
    const e = store.getState().active!.exercises[0];
    store.toggleSet(e.id, e.sets[0].id);
  });
  afterEach(() => jest.useRealTimers());
  const saved = () => store.getState().workouts[0];

  test('trop longue : le début ne bouge pas', () => {
    expect(store.getState().active).toMatchObject({ free: true, marks: [{ at: T0, sec: 0 }] });
    jest.setSystemTime(T0 + 240 * MIN);
    store.finishActive(41);
    expect([saved().startedAt, saved().endedAt]).toEqual([T0, T0 + 41 * MIN]);
    expect(saved()).not.toHaveProperty('marks');
    expect(saved()).not.toHaveProperty('free');
  });
  test('trop courte : la séance a commencé plus tôt, jamais avant la précédente', () => {
    store.finishActive(30);
    expect([saved().startedAt, saved().endedAt]).toEqual([T0 - 30 * MIN, T0]);
    store.startEmpty();
    store.addExercises(['25']);
    const e = store.getState().active!.exercises[0];
    store.toggleSet(e.id, e.sets[0].id);
    store.finishActive(30);
    expect([saved().startedAt, saved().endedAt]).toEqual([T0, T0 + 30 * MIN]);
  });
  test('sans correction, le chrono fait foi', () => {
    jest.setSystemTime(T0 + 50 * MIN);
    store.finishActive();
    expect(saved().endedAt).toBe(T0 + 50 * MIN);
  });
});

describe('programme tiré d’une séance libre', () => {
  const w = workout(new Date(T0), [three('25'), ex('314', [[20, 12], [20, 12], [20, 6]]), three('739')]);

  test('reprend séries, répétitions et repos, en réunissant un exercice fait deux fois', () => {
    const items = routineItems({ exercises: [...w.exercises, ex('25', [[50, 10]])] }, 10);
    expect(items).toEqual([
      { exerciseId: '25', sets: 4, reps: 10, restSec: 90 },
      { exerciseId: '314', sets: 3, reps: 12, restSec: 90 },
      { exerciseId: '739', sets: 3, reps: 10, restSec: 90 },
    ]);
  });
  test('proposé seulement si la séance est fournie et nouvelle', () => {
    expect(worthRoutine(w, [])).toBe(true);
    expect(worthRoutine({ ...w, eased: true }, [])).toBe(false);
    expect(worthRoutine({ ...w, exercises: w.exercises.slice(0, 2) }, [])).toBe(false);
    expect(worthRoutine(w, [{ id: 'r', name: 'Déjà là', exercises: routineItems(w, 10) }])).toBe(false);
    const push = workout(new Date(T0), ['25', '314', '405', '334', '200'].map((id) => three(id)));
    expect(worthRoutine(push, [])).toBe(false);
  });
});
