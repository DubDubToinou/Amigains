import { EXERCISES } from '@/data/catalog';
import { isSession } from '@/lib/game';
import { isEndurance, parseMinutes, setText, sideMeasure } from '@/lib/measures';
import type { SetEntry, WorkoutExercise } from '@/lib/types';
import { bestOf } from '@/lib/workout';

import { workout } from './helpers';

const walk = (patch: Partial<SetEntry> = {}): WorkoutExercise => ({
  id: 'w', exerciseId: '3666', mode: 'time', restSec: 0,
  sets: [{ id: 's', kind: 'work', kg: null, reps: null, seconds: 1800, setting: 12, done: true, ...patch }],
});

test('la marche inclinée se note en pente et en temps, jamais en poids', () => {
  expect(sideMeasure('3666', 'time')).toMatchObject({ unit: ' %' });
  expect(setText('3666', 'time', walk().sets[0])).toBe('30:00, pente 12 %');
  expect(setText('3666', 'time', walk({ setting: null, kg: 40 }).sets[0])).toBe('30:00');
});

test('le poids reste pour les exercices chargés, pas pour les étirements ni le gainage', () => {
  expect(sideMeasure('25', 'reps')).toBe('kg');
  expect(sideMeasure('25', 'time')).toBe('kg');
  expect(sideMeasure('2133', 'time')).toBe('kg');
  expect(sideMeasure('685', 'time')).toBeNull();
  for (const e of EXERCISES.filter((x) => x.stretch)) expect(sideMeasure(e.id, 'time')).toBeNull();
  for (const e of EXERCISES.filter((x) => isEndurance(x.id))) expect(e.mode).toBe('time');
  expect(EXERCISES.filter((x) => isEndurance(x.id))).toHaveLength(12);
});

test('les minutes se saisissent avec ou sans secondes', () => {
  expect(['30', '1,5', '12:30', '12:', '', '1:75', 'x'].map(parseMinutes)).toEqual([1800, 90, 750, 720, null, null, null]);
});

test('dix minutes de cardio font une séance, et un ancien poids ne fait pas de record', () => {
  const at = new Date(2026, 0, 5, 12);
  expect(isSession(workout(at, [walk()]))).toBe(true);
  expect(isSession(workout(at, [walk({ seconds: 300 })]))).toBe(false);
  expect(isSession(workout(at, [walk({ done: false })]))).toBe(false);
  expect(bestOf([workout(at, [walk({ kg: 70 })])], '3666')).toMatchObject({ kg: 0, seconds: 1800 });
});
