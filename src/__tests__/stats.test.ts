import { byMuscle, byZone, calendar, missingZones, split, topExercises, totals, weeklySets } from '@/lib/stats';

import { ex, three, workout } from './helpers';

const now = new Date(2026, 11, 26, 20).getTime(); // samedi
const push = workout(new Date(2026, 11, 22, 18), [three('25', 60), ex('200', [[20, 12]])]);
const legs = workout(new Date(2026, 11, 24, 18), [three('43', 100)]);
const old = workout(new Date(2026, 10, 10, 18), [three('25', 50)]);
const all = [legs, push, old];

test('période et période précédente', () => {
  expect(split(all, 'week', now)).toEqual({ current: [legs, push], previous: [] });
  expect(split(all, 'month', now).previous).toEqual([old]);
  expect(split(all, 'all', now)).toEqual({ current: all, previous: null });
});

test('totaux, échauffements exclus', () => {
  const w = workout(new Date(2026, 11, 22), [three('25', 60)]);
  w.exercises[0].sets[0].kind = 'warmup';
  expect(totals([w])).toEqual({ sessions: 1, minutes: 45, volume: 1200, sets: 2, reps: 20 });
});

test('répartition par zone', () => {
  const z = byZone([push, legs]);
  expect(z.map((x) => [x.zone, x.sets])).toEqual([['pectoraux', 3], ['cuisses', 3], ['bras', 1]]);
  expect(z.reduce((n, x) => n + x.share, 0)).toBeCloseTo(1);
  expect(z.find((x) => x.zone === 'cuisses')!.lastAt).toBe(legs.startedAt);
  expect(missingZones(z)).toEqual(['dos', 'epaules', 'abdos', 'mollets']);
});

test('les étirements ne comptent pas comme travail musculaire', () => {
  expect(byZone([workout(new Date(2026, 11, 22), [three('1511')])])).toEqual([]);
});

test('détail d’une zone', () => {
  expect(byMuscle(all, 'pectoraux')).toEqual([{ muscle: 'pectoraux', sets: 6 }]);
  const top = topExercises(all, 'pectoraux');
  expect(top).toHaveLength(1);
  expect(top[0]).toMatchObject({ exerciseId: '25', sets: 6, best: { kg: 60 } });
  expect(weeklySets(all, 'pectoraux', 2, now).map((w) => w.sets)).toEqual([0, 3]);
});

test('calendrier : semaine en cours à droite, jours à venir vides', () => {
  const c = calendar(all, 2, now);
  expect(c[1]).toEqual([0, 4, 0, 3, 0, 0, null]);
});
