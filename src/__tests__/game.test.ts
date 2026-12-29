import { levelCoins } from '@/lib/economy';
import { computeProgress, levelFor, unlockedBy } from '@/lib/game';
import { targetFor } from '@/lib/targets';
import type { Settings } from '@/lib/types';

import { ex, three, workout } from './helpers';

const settings: Settings = {
  theme: 'auto', language: 'fr', onboarded: true, objective: 'muscle', weeklyTarget: 2, weeklyTargets: [], reminders: false, morning: null, eveningReminder: false, weeklyReview: false, inviteReminder: false, reviewPrompt: true, barKg: 20, plates: 'or',
};
const day = (d: number, h = 18) => new Date(2026, 11, d, h); // Lundi 21 décembre 2026
const now = day(26).getTime();
const weekOf = (monday: number) => [workout(day(monday), [three()]), workout(day(monday + 2), [three()])];

test('XP et jetons d’une séance', () => {
  const w = workout(day(22), [three('25'), three('43')]);
  // 50 + 2 exercices × 10 + 6 séries × 2 ; 20 + 2 × 5
  expect(computeProgress([w], settings, now).gains.get(w.id)).toEqual({ xp: 82, coins: 30, records: 0, comeback: false });
});

test('moins de trois séries : rien à gagner, et la séance ne compte pas', () => {
  const w = workout(day(22), [ex('25', [[60, 10]])]);
  const p = computeProgress([w], settings, now);
  expect(p.xp).toBe(0);
  expect(p.week.done).toBe(0);
});

test('une séance géante est plafonnée', () => {
  const many = Array.from({ length: 40 }, (_, i) => three(String(25 + i)));
  expect(computeProgress([workout(day(22), many)], settings, now).xp).toBe(50 + 100 + 60);
});

describe('streak', () => {
  test('semaines d’affilée', () => {
    const p = computeProgress([...weekOf(21), ...weekOf(14), ...weekOf(7)], settings, now);
    expect(p.streak).toBe(3);
  });
  test('la semaine en cours inachevée ne casse pas le streak', () => {
    const p = computeProgress([...weekOf(14), ...weekOf(7)], settings, now);
    expect(p.streak).toBe(2);
    expect(p.week).toEqual({ done: 0, target: 2 });
  });
  test('une semaine manquée le remet à zéro mais garde le record', () => {
    const p = computeProgress([...weekOf(7), ...weekOf(1)], settings, now);
    expect(p.streak).toBe(0);
    expect(p.bestStreak).toBe(2);
  });
  test('changer d’objectif ne réécrit pas les semaines passées', () => {
    const s = { weeklyTarget: 4, weeklyTargets: [{ from: 0, target: 2 }, { from: day(21, 0).getTime(), target: 4 }] };
    expect(targetFor(s, day(14, 0).getTime())).toBe(2);
    const p = computeProgress([...weekOf(14), ...weekOf(7)], s, now);
    expect(p.streak).toBe(2);
    expect(p.week.target).toBe(4);
  });
});

test('les quêtes sont stables dans la journée et diffèrent selon les jours', () => {
  const ids = (d: number, h: number) =>
    computeProgress([], settings, day(d, h).getTime()).quests.filter((q) => q.period === 'day').map((q) => q.label);
  expect(ids(26, 8)).toEqual(ids(26, 22));
  expect(ids(26, 8)).toHaveLength(3);
  expect(new Set([20, 21, 22, 23, 24, 25, 26].map((d) => ids(d, 12).join())).size).toBeGreaterThan(3);
});

test('supprimer une séance retire exactement ce qu’elle a rapporté', () => {
  const all = [...weekOf(21), ...weekOf(14)];
  const last = all[1];
  const won = unlockedBy(last.id, all, settings)!;
  const order = all.filter((w) => w.startedAt <= last.startedAt);
  const before = computeProgress(order.filter((w) => w !== last), settings, last.startedAt);
  const after = computeProgress(order, settings, last.startedAt);
  expect(after.coins - before.coins).toBe(won.coins);
  expect(won.streak).toBe(2);
  expect(won.badges.map((b) => b.id)).toContain('streak-2');
  expect(won.quests.some((q) => q.id.endsWith('objectif'))).toBe(true);
});

test('niveaux', () => {
  expect(levelFor(0)).toEqual({ level: 1, levelXp: 0, levelSpan: 150 });
  expect(levelFor(150)).toEqual({ level: 2, levelXp: 0, levelSpan: 300 });
  expect(levelFor(449).level).toBe(2);
});

test('deux ans d’historique se calculent vite', () => {
  const list = Array.from({ length: 400 }, (_, i) =>
    workout(new Date(2025, 0, 1 + Math.floor(i * 1.8)), Array.from({ length: 6 }, (_, j) => three(String(25 + ((i + j) % 40))))));
  const t = performance.now();
  computeProgress(list, settings, now);
  expect(performance.now() - t).toBeLessThan(500);
});

test('chaque niveau rapporte des jetons, plus tous les cinq niveaux', () => {
  expect([1, 2, 3, 4, 5, 6, 10].map(levelCoins)).toEqual([0, 50, 100, 150, 350, 400, 750]);
  const w = workout(day(22), Array.from({ length: 8 }, (_, i) => three(String(25 + i))));
  const won = unlockedBy(w.id, [w], settings)!;
  expect(won).toMatchObject({ levelUp: 2, levelFrom: 1 });
  const parts = [...won.quests, ...won.badges].reduce((n, x) => n + x.coins, 0);
  expect(won.coins).toBe(won.gain.coins + parts + 50);
});
