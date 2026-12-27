import { ropeProgress } from '@/lib/rope-goal';
import { climb, duelEnd, duelLeft, readProgram, relayWeek, weekQuestion, type Duel, type Leg, type RopeMember } from '@/lib/together';
import type { Goal, Settings } from '@/lib/types';
import { ropeLabel } from '@/ui/labels';

import { three, workout } from './helpers';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const person = { id: 'a', username: 'a', display_name: 'A' };
const member = (progress: number, joined = true): RopeMember => ({ joined, goal: 'x', progress, updated_at: '', person });

test('la cordée monte selon la moyenne des membres présents', () => {
  expect(climb([member(72), member(48), member(60), member(0, false)])).toEqual({ pct: 60, camp: 3 });
  expect(climb([])).toEqual({ pct: 0, camp: 0 });
});

test('la phrase proposée à la cordée ne révèle pas le poids visé', () => {
  expect(ropeLabel({ id: 'g', createdAt: 0, deadline: null, doneAt: null, type: 'bodyweight', target: 72, start: 80 } as Goal)).not.toMatch(/\d/);
});

test('un duel compte son dernier jour', () => {
  const d = { starts_on: '2026-12-14', days: 14 } as Duel;
  expect(duelEnd(d)).toBe('2026-12-27');
  expect([duelLeft(d, '2026-12-20'), duelLeft(d, '2026-12-27'), duelLeft(d, '2026-12-28')]).toEqual([7, 0, -1]);
});

test('un programme reçu en ligne est vérifié avant usage', () => {
  expect(readProgram('n’importe quoi')).toEqual([]);
  const list = readProgram([null, { sets: 3 }, { exerciseId: '25', sets: 999, reps: '8', restSec: -4 }]);
  expect(list).toEqual([expect.objectContaining({ exerciseId: '25', sets: 10, reps: 10, restSec: 0 })]);
});

test('semaine d’un relais et question commune à tout le cercle', () => {
  expect(relayWeek({ started_on: '2026-12-21' } as Leg, '2026-12-27')).toBe(1);
  expect(relayWeek({ started_on: '2026-12-21' } as Leg, '2026-12-28')).toBe(2);
  expect(weekQuestion('2026-12-21')).toBe(weekQuestion('2026-12-21'));
  expect(weekQuestion('2026-12-21')).not.toBe(weekQuestion('2026-12-28'));
});

test('avancée de régularité sur quatre semaines, plafonnée semaine par semaine', () => {
  const settings: Settings = { theme: 'auto', language: 'fr', onboarded: true, objective: 'muscle', weeklyTarget: 2, weeklyTargets: [], reminders: false, morning: null, eveningReminder: false, weeklyReview: false, inviteReminder: false, reviewPrompt: true, barKg: 20, plates: 'or' };
  const at = (d: number) => workout(new Date(2026, 11, d, 18), [three()]);
  const s = { goals: [], weights: [], pauses: [], settings, workouts: [at(21), at(22), at(23), at(24), at(15)] };
  expect(ropeProgress('semaine', s, new Date(2026, 11, 26, 12).getTime())).toBe(38); // (2 + 1) sur 8
});
