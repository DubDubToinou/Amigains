import { morningFor, type MorningData } from '@/lib/morning';
import { eveningReminders, inviteReminder, morningReminders, trainingReminders, weeklyReminder } from '@/lib/reminders';
import type { Objective, Settings, TrainingDay } from '@/lib/types';

import { three, workout } from './helpers';

const settings: Settings = {
  theme: 'auto', language: 'fr', onboarded: true, objective: 'muscle', weeklyTarget: 3, weeklyTargets: [], reminders: true, morning: { hour: 8, minute: 0 },
  eveningReminder: true, weeklyReview: true, inviteReminder: false, reviewPrompt: true, barKg: 20, plates: 'or',
};
const day = (d: number, h = 18) => new Date(2026, 11, d, h); // Lundi 21 décembre 2026
const on = (...days: number[]) => days.sort((a, b) => b - a).map((d) => workout(day(d), [three()]));
const data = (p: Partial<MorningData> = {}): MorningData => ({
  workouts: [], settings, routines: [], seasons: [], checks: [], health: [], goals: [], plans: [], evenings: [], schedule: [], slots: [],
  pauses: [], purchases: [], bets: [], rests: [], bonuses: [], steps: [], weights: [], ...p,
});
const objective = (o: Objective) => ({ settings: { ...settings, objective: o } });
const at = (d: number, h = 8) => day(d, h).getTime();

test('le type de journée suit la semaine, le repos, l’absence et la pause', () => {
  expect(morningFor(data(), at(21))).toMatchObject({ kind: 'seance', state: '3 séances à placer d’ici dimanche.' });
  expect(morningFor(data(), at(26)).state).toBe('Une seule séance d’ici dimanche compte déjà.');
  expect(morningFor(data({ workouts: on(21, 22) }), at(23)).kind).toBe('repos');
  expect(morningFor(data({ workouts: on(21) }), at(23))).toMatchObject({ kind: 'seance', state: '1 séance sur 3 cette semaine.' });
  expect(morningFor(data({ workouts: on(21, 23, 25) }), at(27))).toMatchObject({ kind: 'repos', state: 'Semaine chargée : 3 séances sur 3.' });
  expect(morningFor(data({ workouts: on(10) }), at(23)).kind).toBe('reprise');
  expect(morningFor(data({ workouts: on(21) }), at(21, 21)).kind).toBe('fait');
  expect(morningFor(data({ pauses: [{ id: 'p', from: '2026-12-20', to: null }] }), at(23)).kind).toBe('pause');
});

test('l’objectif du jour change selon le profil', () => {
  const goals = (o: Objective) => [on(21), on(21, 22)].map((workouts) => morningFor(data({ workouts, ...objective(o) }), at(23)).goal);
  expect(goals('muscle')).toEqual(['Corps entier, machines', 'Récupérer']);
  expect(goals('force')).toEqual(['Force A', 'Récupérer']);
  expect(goals('poids')).toEqual(['Bouger 30 minutes', 'Marcher 20 minutes']);
  expect(goals('bienetre')).toEqual(['Bouger en douceur', 'Souffler 3 minutes']);
});

test('conseille le programme personnel laissé de côté depuis le plus longtemps', () => {
  const routines = ['A', 'B'].map((name) => ({ id: name, name, exercises: [{ exerciseId: '25', sets: 3, reps: 8, restSec: 90 }] }));
  const workouts = [{ ...on(21)[0], title: 'A' }];
  expect(morningFor(data({ workouts, routines }), at(23))).toMatchObject({ goal: 'B', action: { type: 'routine', id: 'B' } });
});

test('remarque les habitudes', () => {
  const tuesdays = [1, 8, 15].map((d) => workout(day(d), [three()]));
  const workouts = [...tuesdays, workout(new Date(2026, 10, 24, 18), [three()]), workout(new Date(2026, 10, 17, 18), [three()])].sort((a, b) => b.startedAt - a.startedAt);
  const m = morningFor(data({ workouts, settings: { ...settings, weeklyTarget: 1 } }), at(22));
  expect(m.habits).toEqual(expect.arrayContaining([
    'Le mardi est un de tes jours : 5 fois sur les 8 dernières semaines.', 'Ton créneau habituel : vers 18 h.', 'Streak de 5 semaines.',
  ]));
});

test('les matins sont programmés un par un, jamais en pause ni une fois la séance faite', () => {
  const list = morningReminders(data({ workouts: on(20, 21) }), at(21, 20));
  expect(list.map((n) => n.id)).toEqual([22, 23, 24, 25, 26, 27].map((d) => `matin:2026-12-${d}`));
  expect(list[0]).toMatchObject({ at: at(22), title: 'Objectif du jour : Récupérer', url: '/morning' });
  expect(list[0].body).toMatch(/^Quelle est ta météo du jour .*Séance faite hier/);
  const pauses = [{ id: 'p', from: '2026-12-21', to: '2026-12-24' }];
  expect(morningReminders(data({ pauses }), at(21, 7)).map((n) => n.id.slice(-2))).toEqual(['25', '26', '27']);
  expect(morningReminders(data({ workouts: [workout(day(21, 6), [three()])] }), at(21, 7))[0].id).toBe('matin:2026-12-22');
  expect(morningReminders(data({ settings: { ...settings, morning: null } }), at(21, 7))).toEqual([]);
});

test('aucune donnée de santé dans une notification, elle reste dans l’app', () => {
  const d = data({
    checks: [{ date: '2026-12-21', sleep: 1, energy: 1, sore: 1, zones: [] }],
    health: [{ date: '2026-12-22', steps: 4000, sleepMin: 312, restingHr: 61 }],
    weights: [{ date: '2026-12-20', kg: 81.4 }], ...objective('poids'),
  });
  expect(morningFor(d, at(21)).body).toContain('On fait court');
  expect(morningFor(d, at(22)).body).toContain('5 h 12');
  const text = JSON.stringify([...morningReminders(d, at(21, 7)), ...weeklyReminder(d, at(21, 7)), ...trainingReminders(d, at(21, 7))].map((n) => [n.title, n.body]));
  expect(text).not.toMatch(/sommeil|nuit|énergie|courbature|poids|81|allég|kg|5 h 12/i);
});

test('soirée, semaine et rappel de séance', () => {
  const d = data({ workouts: on(21, 23) });
  expect(eveningReminders(d, [{ date: '2026-12-23', note: '' }], at(23, 20)).map((n) => n.id.slice(-2))).toEqual(['24', '25', '26', '27']);
  expect(weeklyReminder(d, at(23, 20))[0]).toMatchObject({ at: at(27, 19), body: expect.stringContaining('2 séances sur 3') });
  expect(weeklyReminder(d, at(27, 20))[0].at).toBe(new Date(2027, 0, 3, 19).getTime());
  expect(trainingReminders(d, at(23, 20))[0].at).toBe(at(25, 18));
  const everyDay = data({ schedule: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, time: { hour: 18, minute: 0 }, pick: { type: 'auto' } })) });
  expect(morningReminders(d, at(23, 7)).length + trainingReminders(everyDay, at(23, 5)).length + 5 + 1 + 1 + 1 + 40).toBeLessThanOrEqual(64);
});

describe('jours d’entraînement', () => {
  // Lundi à 18 h, jeudi à 7 h 30.
  const schedule: TrainingDay[] = [
    { weekday: 0, time: { hour: 18, minute: 0 }, pick: { type: 'program', id: 'legs' } },
    { weekday: 3, time: { hour: 7, minute: 30 }, pick: { type: 'auto' } },
  ];

  test('le matin annonce la séance et son heure, le rappel part une heure avant', () => {
    const d = data({ schedule });
    expect(morningReminders(d, at(21, 5))[0]).toMatchObject({ title: 'Aujourd’hui : Jambes à 18\u00a0h', body: expect.stringContaining('changer l’heure') });
    expect(trainingReminders(d, at(21, 5)).map((n) => [n.id, n.at])).toEqual([
      ['rappel:2026-12-21', at(21, 17)], ['rappel:2026-12-24', new Date(2026, 11, 24, 6, 30).getTime()],
    ]);
    expect(morningFor(d, at(22))).toMatchObject({ kind: 'repos', time: null });
  });
  test('l’heure du jour remplace l’habitude, « pas aujourd’hui » la retire', () => {
    const at20 = data({ schedule, slots: [{ date: '2026-12-21', time: { hour: 20, minute: 15 } }] });
    expect(trainingReminders(at20, at(21))[0].at).toBe(new Date(2026, 11, 21, 19, 15).getTime());
    const off = data({ schedule, slots: [{ date: '2026-12-21', time: null }] });
    expect(morningFor(off, at(21)).kind).toBe('repos');
    expect(trainingReminders(off, at(21)).map((n) => n.id)).toEqual(['rappel:2026-12-24']);
  });
  test('pas de rappel une fois la séance faite, en pause, ou si la forme est basse sans choix de l’heure', () => {
    const first = (p: Partial<MorningData>) => trainingReminders(data({ schedule, ...p }), at(21, 12))[0]?.id;
    expect(first({})).toBe('rappel:2026-12-21');
    expect(first({ workouts: [workout(day(21, 10), [three()])] })).toBe('rappel:2026-12-24');
    expect(first({ pauses: [{ id: 'p', from: '2026-12-21', to: null }] })).toBeUndefined();
    const checks = [{ date: '2026-12-21', sleep: 1, energy: 1, sore: 1, zones: [] }] as MorningData['checks'];
    expect(first({ checks })).toBe('rappel:2026-12-24');
    expect(first({ checks, slots: [{ date: '2026-12-21', time: { hour: 18, minute: 0 } }] })).toBe('rappel:2026-12-21');
  });
});

test('l’idée d’inviter arrive le premier samedi du mois, au bon moment seulement', () => {
  const s = { settings: { ...settings, inviteReminder: true } };
  const active = data({ ...s, workouts: on(28) });
  const ids = (d: MorningData, invitedAt: number | null, now: number) => inviteReminder(d, invitedAt, now).map((n) => n.id);
  expect(ids(active, null, at(29))).toEqual(['amis:2027-01-02']);
  expect(new Date(inviteReminder(active, null, at(29))[0].at).getHours()).toBe(11);
  expect(ids(data({ ...s, workouts: on(1) }), null, at(2))).toEqual(['amis:2026-12-05']);
  expect(ids(data({ ...s, workouts: on(5) }), null, at(5, 12))).toEqual([]); // Le prochain est trop loin.
  expect(ids(active, at(20), at(29))).toEqual([]);
  expect(ids(active, new Date(2026, 10, 1).getTime(), at(29))).toEqual(['amis:2027-01-02']);
  expect(ids(data({ ...s, workouts: on(10) }), null, at(29))).toEqual([]);
  expect(ids(data({ ...s, workouts: on(28), pauses: [{ id: 'p', from: '2026-12-28', to: null }] }), null, at(29))).toEqual([]);
  expect(ids(data({ workouts: on(28) }), null, at(29))).toEqual([]);
});

test('sans Premium, ni les notifications ni le bilan ne mènent à un écran réservé', () => {
  const free = [...morningReminders(data(), at(21, 7), true), ...trainingReminders(data(), at(21, 7), true)];
  expect(free.length).toBeGreaterThan(0);
  expect(free.every((n) => n.url === '/' || n.url === '/morning')).toBe(true);
  for (const o of ['muscle', 'poids', 'bienetre'] as Objective[]) {
    for (const now of [at(23), at(22, 21)])
      expect(morningFor(data({ workouts: on(21, 22), ...objective(o) }), now, true).action).toMatchObject({ to: '/stats' });
  }
});

test('sans Premium, le conseil reste dans les programmes gratuits, sauf un programme déjà choisi', () => {
  const id = (d: MorningData) => morningFor(d, at(23), true).action;
  expect(id(data({ workouts: on(21), ...objective('force') }))).toEqual({ type: 'program', id: 'full-body-machines' });
  expect(id(data({ workouts: on(21), ...objective('bienetre') }))).toEqual({ type: 'program', id: 'maison' });
  const schedule = [{ weekday: 2, time: { hour: 18, minute: 0 }, pick: { type: 'program' as const, id: 'push' } }];
  expect(id(data({ workouts: on(21), schedule }))).toEqual({ type: 'program', id: 'push' });
});
