import { findGhost, race } from '@/lib/ghost';
import { insights } from '@/lib/insights';
import { adapt, planFor } from '@/lib/mood';
import { goalPath } from '@/lib/path';
import { findPlateaus, referenceWorkouts, variantOf } from '@/lib/plateau';
import { prescription, seasonRecap, seasonWeek } from '@/lib/season';
import type { Check, Goal } from '@/lib/types';
import { setsOf, weekStart } from '@/lib/workout';

import { ex, workout } from './helpers';

const DAY = 86400000;
const now = new Date(2026, 11, 27, 12).getTime();
const ago = (d: number, h = 18) => new Date(new Date(now - d * DAY).setHours(h));
const bench = (d: number, kg: number, reps = 8, h = 18) => workout(ago(d, h), [ex('25', [[kg, reps], [kg, reps], [kg, reps]])]);

test('fantôme : la séance la plus proche de deux mois, puis les répétitions qui manquent', () => {
  const list = [bench(3, 80), bench(30, 75), bench(57, 70), bench(120, 60)];
  const g = findGhost(list, '25', 'reps', 'avant', now)!;
  expect(g.sets[0].kg).toBe(70);
  expect(findGhost(list.slice(0, 1), '25', 'reps', 'avant', now)).toBeNull();
  expect(findGhost(list, '25', 'reps', 'record', now)!.sets[0].kg).toBe(80);
  const today = setsOf(bench(0, 80, 7), '25');
  const r = race(today.slice(0, 1), { ...today[1], done: false }, g, 'reps');
  expect(r).toMatchObject({ mine: 560, ghost: 560, lead: 0, ghostTotal: 1680 });
  expect(r.need).toBe(8); // 7 répétitions à 80 kg égalisent, la 8e passe devant.
});

test('météo du corps : on allège sans descendre sous deux séries', () => {
  expect(planFor({ sleep: 3, energy: 3, sore: 1 }).level).toBe('normal');
  expect(planFor({ sleep: 1, energy: 1, sore: 2 }).level).toBe('court');
  const w = workout(ago(0), [ex('25', [[80, 8], [80, 8], [80, 8]]), ex('43', [[100, 5], [100, 5]])]);
  const fresh = { exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, done: false })) })) };
  const check: Check = { date: 'x', sleep: 1, energy: 1, sore: 3, zones: ['cuisses'] };
  const r = adapt(fresh, check);
  expect(r.aside).toEqual(['43']);
  expect(r.exercises[0].sets.map((s) => s.kg)).toEqual([72.5, 72.5]);
});

test('blocage : signalé après trois séances sans mieux, pas quand ça monte', () => {
  const stuck = [bench(2, 80), bench(9, 80), bench(16, 80), bench(24, 80, 9), bench(31, 77.5)];
  expect(findPlateaus(stuck, now)[0]).toMatchObject({ exerciseId: '25', sessions: 3 });
  expect(findPlateaus([bench(2, 85), ...stuck.slice(1)], now)).toEqual([]);
  expect(variantOf('25')).toBeTruthy();
});

test('après un allègement, on repart des charges d’avant', () => {
  const list = [bench(2, 65, 12), bench(20, 80)];
  const tweak = { exerciseId: '25', kind: 'leger' as const, from: now - 10 * DAY, until: now - DAY, swap: null };
  expect(referenceWorkouts(list, [tweak], '25').map((w) => w.exercises[0].sets[0].kg)).toEqual([80]);
  expect(referenceWorkouts([{ ...list[0], eased: true }, list[1]], [], '25')).toHaveLength(1);
});

test('saison : la charge monte de semaine en semaine et le film résume', () => {
  const loads = Array.from({ length: 12 }, (_, i) => prescription(i + 1, 100).kg);
  expect(loads).toEqual([65, 65, 67.5, 70, 75, 77.5, 80, 82.5, 85, 87.5, 90, 102.5]);
  const start = weekStart(now - 21 * DAY);
  const s = { id: 's', exerciseId: '25', start, startKg: 90, endedAt: null };
  expect(seasonWeek(s, now)).toBe(4);
  expect(seasonWeek(s, now + 200 * DAY)).toBe(13);
  const r = seasonRecap(s, [bench(2, 85), bench(16, 80), bench(90, 60)], { weeklyTarget: 1, weeklyTargets: [] });
  expect(r.sessions).toBe(2);
  expect(r.weeks.filter(Boolean)).toHaveLength(2);
  expect(r.toKg).toBeGreaterThan(100);
});

test('ce qui te réussit : rien avant 15 séances, puis les écarts', () => {
  const list = Array.from({ length: 24 }, (_, i) => bench(2 * i + 1, i % 2 ? 80 : 84, 8, i % 2 ? 19 : 10));
  expect(insights(list.slice(0, 10), []).list).toEqual([]);
  const hour = insights(list, []).list.find((x) => x.id === 'heure')!;
  expect(hour.a.score).toBeGreaterThan(hour.b.score);
});

describe('chemin recalculé', () => {
  const goal: Goal = { id: 'g', type: 'lift', exerciseId: '25', target: 100, start: 80, createdAt: now - 40 * DAY, deadline: '2027-02-05' };
  test('étapes datées, dernière étape à l’échéance', () => {
    const p = goalPath(goal, [bench(20, 85)], [], [], now);
    expect(p.steps.map((s) => s.value)).toEqual([85, 87.5, 92.5, 95, 100]);
    expect(p.steps[0].done).toBe(true);
    expect(p.steps.at(-1)!.date).toBe('2027-02-05');
    expect(p.shift).toBeGreaterThan(0);
  });
  test('en avance quand on progresse vite, date estimée quand on traîne', () => {
    expect(goalPath(goal, [bench(2, 92.5)], [], [], now).shift).toBeLessThan(0);
    expect(goalPath(goal, [bench(2, 82.5)], [], [], now).likely).not.toBeNull();
  });
  test('la pause repousse l’échéance', () => {
    const p = goalPath(goal, [], [], [{ id: 'p', from: '2026-12-01', to: '2026-12-07' }], now);
    expect(p.deadline).toBe('2027-02-12');
  });
  test('perdre du poids : une étape franchie puis reperdue n’est plus franchie', () => {
    const g: Goal = { id: 'w', type: 'bodyweight', target: 75, start: 80, createdAt: now - 40 * DAY, deadline: null };
    const at = (d: number, kg: number) => ({ date: ago(d).toISOString().slice(0, 10), kg });
    expect(goalPath(g, [], [at(20, 78.8), at(2, 79.6)], [], now).steps.some((s) => s.done)).toBe(false);
    expect(goalPath(g, [], [at(20, 79), at(2, 78.5)], [], now).steps[0].done).toBe(true);
  });
});
