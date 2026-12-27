import { EXERCISES, getExercise, searchExercises } from '@/data/catalog';
import { PROGRAMS } from '@/data/programs';
import { clock, dayKey, num, parseDate, parseNum } from '@/lib/format';
import { goalProgress } from '@/lib/goals';
import { barMode, platesPerSide } from '@/lib/plates';
import { shareable } from '@/lib/share';
import type { ActiveWorkout, Goal } from '@/lib/types';
import {
  finishWorkout, lastPerformance, newRecords, oneRepMax, weekDays, weekStart, weeklyVolume, workoutVolume,
} from '@/lib/workout';

import { ex, three, workout } from './helpers';

describe('catalogue', () => {
  test('chaque exercice a un nom, des étapes en français et un identifiant unique', () => {
    expect(EXERCISES).toHaveLength(1324);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(1324);
    expect(new Set(EXERCISES.map((e) => e.name)).size).toBe(1324);
    expect(EXERCISES.every((e) => e.name && e.steps.length > 0 && e.steps.every((s) => s.trim()))).toBe(true);
  });
  test('les programmes ne citent que des exercices existants', () => {
    for (const p of PROGRAMS) for (const id of p.exerciseIds) expect(getExercise(id)).toBeDefined();
  });
  test('la recherche ignore les accents et trouve aussi le nom anglais', () => {
    expect(searchExercises({ query: 'developpe couche barre' })[0].id).toBe('25');
    expect(searchExercises({ query: 'bench press' }).some((e) => e.id === '25')).toBe(true);
    expect(searchExercises({ query: 'tractions pronation' })[0].id).toBe('652');
    expect(searchExercises({ query: 'zzzz' })).toEqual([]);
  });
  test('avec et sans machine se partagent tout le catalogue', () => {
    const n = searchExercises({ kind: 'machine' }).length + searchExercises({ kind: 'libre' }).length;
    expect(n).toBe(1324);
  });
});

test('formats', () => {
  expect(clock(75)).toBe('1:15');
  expect(clock(3700)).toBe('1:01:40');
  expect(num(1250.5)).toBe('1\u202f250,5');
  expect(parseNum('82,5')).toBe(82.5);
  expect(parseNum('')).toBeNull();
  expect(parseNum('abc')).toBeNull();
  expect(parseDate('29/02/2028')).toBe('2028-02-29');
  expect(parseDate('31/02/2027')).toBeNull();
});

test('disques par côté', () => {
  expect(platesPerSide(100, 20)).toEqual({ plates: [25, 15], missing: 0 });
  expect(platesPerSide(62.5, 20)).toEqual({ plates: [20, 1.25], missing: 0 });
  expect(platesPerSide(61, 20)).toEqual({ plates: [20], missing: 1 });
  expect(platesPerSide(20, 20).plates).toEqual([]);
  // Barre non comptée : tout le poids noté est en disques.
  expect(platesPerSide(40, 0)).toEqual({ plates: [20], missing: 0 });
  expect(platesPerSide(2.5, 0)).toEqual({ plates: [1.25], missing: 0 });
  expect([barMode('barre', 20), barMode('barre-ez', 20), barMode('halteres', 20)]).toEqual(['total', null, null]);
  expect([barMode('barre', 0), barMode('barre-ez', 0), barMode('smith', 0), barMode('halteres', 0)]).toEqual(['disques', 'disques', 'disques', null]);
});

describe('séances', () => {
  const monday = new Date(2026, 11, 21, 18);
  test('les échauffements ne comptent pas dans le volume', () => {
    const e = three();
    e.sets[0].kind = 'warmup';
    expect(workoutVolume({ exercises: [e] })).toBe(1200);
  });
  test('terminer ne garde que les séries validées', () => {
    const e = three();
    e.sets[2].done = false;
    const a: ActiveWorkout = {
      id: 'a', title: 'T', startedAt: 0, rest: null, stopwatch: null, exercises: [e, { ...three('43'), sets: [] }],
    };
    const w = finishWorkout(a, 1000)!;
    expect(w.exercises).toHaveLength(1);
    expect(w.exercises[0].sets).toHaveLength(2);
    expect(finishWorkout({ ...a, exercises: [] }, 1000)).toBeNull();
  });
  test('1RM estimé', () => {
    expect(oneRepMax(100, 1)).toBe(100);
    expect(oneRepMax(100, 6)).toBe(120);
    expect(oneRepMax(100, 20)).toBeNull();
  });
  test('la première fois n’est pas un record, la hausse suivante oui', () => {
    const a = workout(monday, [three('25', 60)]);
    const b = workout(new Date(2026, 11, 23), [three('25', 62.5)]);
    expect(newRecords(a, [b, a])).toEqual([]);
    expect(newRecords(b, [b, a])).toEqual([{ exerciseId: '25', label: 'kg', value: 62.5 }]);
    expect(lastPerformance([b, a], '25')![0].kg).toBe(62.5);
  });
  test('la semaine commence le lundi, y compris vue du dimanche', () => {
    expect(dayKey(weekStart(new Date(2026, 11, 27, 23).getTime()))).toBe('2026-12-21');
    const w = workout(monday, [three()]);
    expect(weekDays([w], new Date(2026, 11, 27).getTime())).toEqual([true, false, false, false, false, false, false]);
  });
  test('volume hebdomadaire à travers le changement d’heure', () => {
    const w = workout(new Date(2026, 9, 20), [three()]);
    const weeks = weeklyVolume([w], 3, new Date(2026, 9, 28).getTime());
    expect(weeks.map((x) => x.volume)).toEqual([0, 1800, 0]);
  });
  test('résumé partagé', () => {
    const s = shareable(workout(monday, [ex('25', [[60, 10], [80, 5]]), ex('662', [[null, 20]])]));
    expect(s.exercises.map((e) => e.best)).toEqual(['80 kg × 5', '20 rép.']);
  });
});

describe('objectifs', () => {
  const at = new Date(2026, 11, 20).getTime();
  const now = new Date(2026, 11, 26).getTime();
  const base = { id: 'g', createdAt: at, deadline: null };
  const list = [workout(new Date(2026, 11, 22), [three('25', 80)]), workout(new Date(2026, 11, 1), [three('25', 120)])];
  test('charge : progression depuis le point de départ', () => {
    const g: Goal = { ...base, type: 'lift', exerciseId: '25', target: 100, start: 60 };
    expect(goalProgress(g, list, [], now)).toMatchObject({ current: 80, ratio: 0.5, reached: false });
  });
  test('séances : celles d’avant l’objectif ne comptent pas', () => {
    expect(goalProgress({ ...base, type: 'sessions', target: 2 }, list, [], now).current).toBe(1);
  });
  test('poids de corps : fonctionne à la baisse', () => {
    const g: Goal = { ...base, type: 'bodyweight', target: 70, start: 80 };
    expect(goalProgress(g, [], [{ date: '2026-12-24', kg: 75 }], now).ratio).toBe(0.5);
    expect(goalProgress(g, [], [{ date: '2026-12-24', kg: 82 }], now).ratio).toBe(0);
    expect(goalProgress(g, [], [{ date: '2026-12-24', kg: 69 }], now).reached).toBe(true);
  });
  test('échéance passée', () => {
    expect(goalProgress({ ...base, deadline: '2026-12-25', type: 'sessions', target: 9 }, list, [], now).late).toBe(true);
  });
});
