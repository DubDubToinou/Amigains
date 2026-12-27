import { betState } from '@/lib/economy';
import { trackStates } from '@/lib/firsts';
import { dayKey } from '@/lib/format';
import { computeProgress, type Life } from '@/lib/game';
import { isPaused, shiftDeadline } from '@/lib/pause';
import type { Settings } from '@/lib/types';

import { ex, three, workout } from './helpers';

const settings: Settings = {
  theme: 'auto', language: 'fr', onboarded: true, objective: 'muscle', weeklyTarget: 1, weeklyTargets: [], reminders: false, morning: null, eveningReminder: false, weeklyReview: false, inviteReminder: false, reviewPrompt: true, barKg: 20, plates: 'or',
};
const life = (p: Partial<Life>): Life => ({ pauses: [], purchases: [], bets: [], rests: [], bonuses: [], steps: [], weights: [], checks: [], evenings: [], plans: [], ...p });
const day = (d: number, h = 18) => new Date(2026, 11, d, h); // Lundi 21 décembre 2026
const now = day(26).getTime();
// Semaines du 30 novembre et du 7 décembre faites, celle du 14 manquée, celle du 21 faite.
const holes = [workout(day(1), [three()]), workout(day(8), [three()]), workout(day(22), [three()])];

test('une semaine manquée casse le streak, une pause ou un bouclier le protège', () => {
  expect(computeProgress(holes, settings, now).streak).toBe(1);
  const paused = life({ pauses: [{ id: 'p', from: '2026-12-14', to: '2026-12-18' }] });
  expect(computeProgress(holes, settings, now, paused).streak).toBe(3);
  const shield = life({ purchases: [{ id: 'b', item: 'bouclier', price: 200, at: day(10).getTime() }] });
  const p = computeProgress(holes, settings, now, shield);
  expect([p.streak, p.shields]).toEqual([3, 0]);
  const late = life({ purchases: [{ id: 'b', item: 'bouclier', price: 200, at: day(23).getTime() }] });
  expect(computeProgress(holes, settings, now, late)).toMatchObject({ streak: 1, shields: 1 });
});

test('le retour après une semaine sans séance est récompensé, pas la première séance', () => {
  const g = computeProgress(holes, settings, now).gains;
  expect(holes.map((w) => g.get(w.id)!.comeback)).toEqual([false, false, true]);
  expect(g.get(holes[2].id)!.coins).toBe(20 + 5 + 60);
});

test('achats et mises : le solde ne descend jamais sous zéro', () => {
  const base = computeProgress(holes, settings, now).coins;
  const bet = { id: 'm', amount: 50, target: 1, at: day(20).getTime(), deadline: '2027-01-02' };
  expect(computeProgress(holes, settings, now, life({ bets: [bet] })).coins).toBe(base + 50);
  expect(computeProgress(holes, settings, now, life({ bets: [{ ...bet, target: 5 }] })).coins).toBe(base - 50);
  expect(computeProgress(holes, settings, now, life({ purchases: [{ id: 'x', item: 'neon', price: 99999, at: 1 }] })).coins).toBe(0);
});

test('une mise est perdue après l’échéance, repoussée par les pauses', () => {
  const bet = { id: 'm', amount: 50, target: 3, at: day(1, 8).getTime(), deadline: '2026-12-14' };
  expect(betState(bet, holes, [], '2026-12-14').status).toBe('running');
  expect(betState(bet, holes, [], '2026-12-15').status).toBe('lost');
  const pause = [{ id: 'p', from: '2026-12-05', to: '2026-12-14' }];
  expect(betState(bet, holes, pause, '2026-12-22')).toEqual({ status: 'won', done: 3, deadline: '2026-12-24' });
});

test('jours de repos : trois par semaine au plus, jamais un jour de séance', () => {
  const rests = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'].map((date) => ({ date, kind: 'marche' as const }));
  const gain = computeProgress(holes, settings, now, life({ rests })).earned - computeProgress(holes, settings, now).earned;
  expect(gain).toBe(15);
  const same = computeProgress(holes, settings, now, life({ rests: [rests[1]] })).earned;
  expect(same).toBe(computeProgress(holes, settings, now).earned);
});

test('pause sans fin : elle court, et ne compte que les jours passés', () => {
  const p = [{ id: 'p', from: '2026-12-20', to: null }];
  expect(isPaused(p, '2027-05-01')).toBe(true);
  expect(isPaused(p, '2026-12-19')).toBe(false);
  expect(shiftDeadline('2026-12-31', '2026-12-01', p, '2026-12-26')).toBe('2027-01-07');
});

test('premières fois : une vraie traction valide les étapes d’avant', () => {
  const of = (id: string, list = [workout(day(22), [ex('652', [[0, 1]])])]) => trackStates(list, [{ date: dayKey(now), kg: 80 }], []).find((t) => t.track.id === id)!;
  expect(of('traction')).toMatchObject({ next: 5, finished: true });
  expect(of('pompes').next).toBe(0);
  expect(of('squat', [workout(day(22), [ex('43', [[60, 5]])])]).next).toBe(2);
});
