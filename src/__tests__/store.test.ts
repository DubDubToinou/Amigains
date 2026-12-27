import AsyncStorage from '@react-native-async-storage/async-storage';

import { PROGRAMS } from '@/data/programs';
import * as store from '@/store/store';

import { three, workout } from './helpers';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeAll(store.loadStore);
beforeEach(async () => {
  await store.eraseAll();
  await store.flush();
});
const active = () => store.getState().active!;

test('séance complète : charge, repos, fin, puis reprise des charges', async () => {
  store.startProgram(PROGRAMS[1]);
  const e = active().exercises[0];
  expect(e.sets).toHaveLength(4);
  store.updateSet(e.id, e.sets[0].id, { kg: 82.5, reps: 8 });
  expect(store.toggleSet(e.id, e.sets[0].id)).toEqual({ ok: true, restSec: 90 });
  expect(active().rest!.endsAt).toBeGreaterThan(Date.now() + 88000);
  store.adjustRest(-200);
  expect(active().rest).toBeNull();
  const id = store.finishActive()!;
  expect(store.getState().active).toBeNull();
  expect(store.getState().workouts[0].exercises).toHaveLength(1);
  await store.flush();
  expect(await AsyncStorage.getItem(`sc:workout:${id}`)).toContain('82.5');
  store.startProgram(PROGRAMS[1]);
  expect(active().exercises[0].sets[0].kg).toBe(82.5);
});

test('une série vide ne peut pas être validée, une séance vide ne peut pas être terminée', () => {
  store.startEmpty();
  store.addExercises(['25']);
  const e = active().exercises[0];
  store.updateSet(e.id, e.sets[0].id, { reps: null });
  expect(store.toggleSet(e.id, e.sets[0].id).ok).toBe(false);
  expect(store.finishActive()).toBeNull();
  expect(store.getState().active).not.toBeNull();
});

test('le chronomètre remplit la durée de la série', () => {
  jest.useFakeTimers();
  store.startEmpty();
  store.addExercises(['3419']);
  const e = active().exercises[0];
  expect(e.mode).toBe('time');
  store.toggleStopwatch(e.id, e.sets[0].id);
  jest.advanceTimersByTime(42000);
  store.toggleStopwatch(e.id, e.sets[0].id);
  expect(active().exercises[0].sets[0].seconds).toBe(42);
  jest.useRealTimers();
});

test('une séance supprimée ne revient pas depuis le compte', () => {
  const w = workout(new Date(), [three()]);
  store.attachAccount('alice');
  store.mergeRemote([w]);
  store.deleteWorkout(w.id);
  expect(store.getState().deleted).toEqual([w.id]);
  store.mergeRemote([w]);
  expect(store.getState().workouts).toEqual([]);
});

test('changer de compte ne transfère pas les séances de l’ancien', () => {
  const mine = workout(new Date(2026, 1, 1), [three()]);
  store.attachAccount('alice');
  store.mergeRemote([mine]);
  store.startEmpty();
  store.addExercises(['25']);
  const e = active().exercises[0];
  store.toggleSet(e.id, e.sets[0].id);
  const local = store.finishActive();
  store.attachAccount('bob');
  expect(store.getState().workouts.map((w) => w.id)).toEqual([local]);
  expect(store.getState().synced).toEqual([]);
});

test('notifications actives au départ, bilan à 8 h', () => {
  expect(store.getState().settings).toMatchObject({
    morning: { hour: 8, minute: 0 }, reminders: true, eveningReminder: true, weeklyReview: true, inviteReminder: true,
  });
});

test('thème : celui du téléphone au départ, puis le choix est retrouvé à la réouverture', async () => {
  expect(store.getState().settings.theme).toBe('auto');
  store.updateSettings({ theme: 'dark' });
  await store.flush();
  await jest.isolateModulesAsync(async () => {
    const disk = await AsyncStorage.getItem('sc:core');
    const storage = jest.requireMock('@react-native-async-storage/async-storage');
    await storage.setItem('sc:core', disk);
    const reopened = jest.requireActual('@/store/store') as typeof store;
    await reopened.loadStore();
    expect(reopened.getState().settings.theme).toBe('dark');
  });
});
