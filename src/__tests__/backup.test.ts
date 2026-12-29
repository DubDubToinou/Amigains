import { backupHash, readBackup, snapshot, type Backup } from '@/lib/backup';
import { computeProgress, type Life } from '@/lib/game';
import type { Goal, Routine } from '@/lib/types';
import * as store from '@/store/store';

import { three, workout } from './helpers';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
beforeAll(store.loadStore);
beforeEach(() => store.eraseAll());

const routine = (id: string, name = id): Routine => ({ id, name, exercises: [] });
const lift: Goal = { id: 'lourd', createdAt: 2, deadline: null, type: 'lift', exerciseId: '25', target: 100, start: 80 };
const weight: Goal = { id: 'poids', createdAt: 1, deadline: null, type: 'bodyweight', target: 70, start: 80 };
/** Passage par la base : les champs reviennent dans un autre ordre. */
const online = (b: Backup): Backup => {
  const turn = (x: unknown): unknown => (Array.isArray(x) ? x.map(turn) : x && typeof x === 'object'
    ? Object.fromEntries(Object.entries(x).reverse().map(([k, v]) => [k, turn(v)])) : x);
  return readBackup(turn(JSON.parse(JSON.stringify(b))))!;
};
/** Ce que fait un échange réussi avec le compte. */
const send = (version = 1) => {
  const data = snapshot(store.getState());
  store.markBackup(version, backupHash(data), data);
  return online(data);
};
const coins = () => {
  const s = store.getState();
  return computeProgress(s.workouts, s.settings, Date.now(), s as Life).coins;
};

test('rien de la santé ne part', () => {
  store.logWeight(80);
  store.logWaist(85);
  store.addGoal(weight);
  store.addGoal(lift);
  store.saveCheck({ date: '2026-12-28', sleep: 1, energy: 1, sore: 3, zones: ['dos'] }, false);
  store.saveEvening('nuit agitée');
  store.logRest('sommeil');
  store.addMeal({ name: 'Riz', protein: 5, kcal: 100 });
  store.saveSupplement({ id: 's', name: 'Créatine', dose: '3 g', when: { type: 'apres-seance' }, stock: null });
  const sent = snapshot(store.getState());
  expect(sent.goals).toEqual([lift]);
  expect(Object.keys(sent).sort()).toEqual([
    'bets', 'bonuses', 'favorites', 'goals', 'pauses', 'plans', 'purchases', 'routines', 'schedule', 'seasons', 'settings', 'steps',
  ]);
  expect(Object.keys(sent.settings).sort()).toEqual(['barKg', 'objective', 'plates', 'weeklyTarget', 'weeklyTargets']);
  expect(sent.plans.some((p) => p.mode === 'fatigue' || p.mode === 'leger')).toBe(false);
  expect(JSON.stringify(sent)).not.toMatch(/agitée|sommeil|Riz|Créatine|sleep|energy|"sore"/);
});

test('un nouveau téléphone retrouve les mêmes jetons, sans les données privées', () => {
  store.addBonus('bienvenue', 150);
  store.logRest('marche');
  store.saveEvening('');
  store.buy('cuivre', 100);
  store.addGoal(weight);
  const before = coins();
  expect(before).toBeGreaterThan(50);
  const data = send();
  // Le téléphone d'origine relit sa sauvegarde : rien ne compte deux fois, l'objectif de poids reste.
  store.restoreBackup(data, false);
  expect(coins()).toBe(before);
  expect(store.getState().goals).toEqual([weight]);
  expect(store.getState().rests).toHaveLength(1);
  expect(backupHash(snapshot(store.getState()))).toBe(backupHash(data));
  return store.eraseAll().then(() => {
    store.addBonus('bienvenue', 150);
    store.restoreBackup(data, true);
    expect(coins()).toBe(before);
    expect(store.getState()).toMatchObject({ rests: [], evenings: [], goals: [] });
  });
});

test('première fois : tout est réuni, les réglages du compte gagnent', async () => {
  store.saveRoutine(routine('a'));
  store.setWeeklyTarget(5);
  const data = send();
  await store.eraseAll();
  store.saveRoutine(routine('b'));
  store.setWeeklyTarget(2);
  store.updateSettings({ theme: 'dark' });
  store.restoreBackup(data, true);
  const s = store.getState();
  expect(s.routines.map((r) => r.id)).toEqual(['a', 'b']);
  expect(s.settings).toMatchObject({ weeklyTarget: 5, theme: 'dark' });
});

test('ensuite : une suppression faite ailleurs passe, un changement d’ici n’est pas perdu', () => {
  store.saveRoutine(routine('a'));
  store.saveRoutine(routine('b'));
  const both = send();
  const without = { ...both, routines: [routine('a', 'renommé')] };
  store.restoreBackup(without, false);
  expect(store.getState().routines).toEqual([routine('a', 'renommé')]);
  store.saveRoutine(routine('a', 'modifié ici'));
  store.saveRoutine(routine('c'));
  store.restoreBackup(without, true);
  expect(store.getState().routines.map((r) => r.name)).toEqual(['modifié ici', 'c']);
});

test('changer de compte ne transfère que ce qui n’était pas sauvegardé', () => {
  store.attachAccount('alice');
  store.saveRoutine(routine('a'));
  store.buy('cuivre', 0);
  store.addGoal(weight);
  send();
  store.saveRoutine(routine('b'));
  store.attachAccount('bob');
  const s = store.getState();
  expect(s.routines.map((r) => r.id)).toEqual(['b']);
  expect(s.purchases).toEqual([]);
  expect(s.backup).toBeNull();
  expect(s.goals).toEqual([weight]);
});

test('supprimer son compte garde tout sur le téléphone', () => {
  store.attachAccount('alice');
  store.saveRoutine(routine('a'));
  send();
  store.forgetAccount();
  expect(store.getState()).toMatchObject({ backup: null, account: null, routines: [routine('a')] });
  store.attachAccount('bob');
  expect(store.getState().routines).toHaveLength(1);
});

test('un repos suivi d’une séance le même jour ne rapporte pas de bonus', () => {
  store.logRest('etirement');
  store.mergeRemote([workout(new Date(), [three()], 1)]);
  expect(snapshot(store.getState()).bonuses.filter((b) => b.id.startsWith('repos:'))).toEqual([]);
});

test('une sauvegarde illisible est refusée, une liste manquante est vide', () => {
  expect(readBackup(null)).toBeNull();
  expect(readBackup({ purchases: [] })).toBeNull();
  expect(readBackup({ settings: {}, routines: 'x' })).toMatchObject({ routines: [], goals: [] });
});
