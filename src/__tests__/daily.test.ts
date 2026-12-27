import AsyncStorage from '@react-native-async-storage/async-storage';

import { currentPlan, isRecovery, planDay, type DayInput } from '@/lib/daily';
import { addDays, dayKey, dayTime } from '@/lib/format';
import { computeProgress, measure, unlockedBy, type Life } from '@/lib/game';
import type { Check, Objective, Workout } from '@/lib/types';
import * as store from '@/store/store';

import { ex, three, workout } from './helpers';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const day = (d: number, h = 18) => new Date(2026, 11, d, h); // Lundi 21 décembre 2026
const TODAY = '2026-12-24';
const base = (p: Partial<DayInput> = {}, objective: Objective = 'muscle'): DayInput => ({
  workouts: [], settings: { objective, weeklyTarget: 3, weeklyTargets: [] }, goals: [], weights: [], checks: [], pauses: [],
  rests: [], evenings: [], plans: [], schedule: [], slots: [], ...p,
});
const life = (x: DayInput): Life => ({ ...x, purchases: [], bets: [], bonuses: [], steps: [] });
const check = (p: Partial<Check> = {}): Check => ({ date: TODAY, sleep: 3, energy: 3, sore: 1, zones: [], ...p });
/** Développé couché et squat : dos, bras et abdos restent délaissés. */
const usual = [12, 15, 18, 22].map((d) => workout(day(d), [three('25'), three('43')]));
const kinds = (x: DayInput, date = TODAY) => planDay(x, date).quests.map((q) => q.kind);
const mode = (x: DayInput, date = TODAY) => planDay(x, date).mode;

describe('type de journée', () => {
  test('débuts, séance, reprise et pause', () => {
    expect(mode(base())).toBe('debut');
    expect(mode(base({ workouts: usual }))).toBe('seance');
    expect(mode(base({ workouts: usual }), '2026-12-30')).toBe('reprise');
    const paused = base({ workouts: usual, pauses: [{ id: 'p', from: '2026-12-23', to: null }] });
    expect(planDay(paused, TODAY)).toEqual({ date: TODAY, mode: 'pause', quests: [] });
  });
  test('semaine remplie ou jours enchaînés : aucun défi ne demande de s’entraîner', () => {
    const settings = { objective: 'muscle' as const, weeklyTarget: 1, weeklyTargets: [] };
    const full = base({ workouts: usual, settings });
    expect(mode(full)).toBe('semaine');
    const row = base({ workouts: [...usual, workout(day(23), [three()])] });
    expect(mode(row)).toBe('enchaine');
    for (const x of [full, row]) expect(kinds(x)).not.toContain('seance');
  });
  test('la météo du corps allège, puis met au repos', () => {
    expect(mode(base({ workouts: usual, checks: [check({ sleep: 1 })] }))).toBe('leger');
    expect(mode(base({ workouts: usual, checks: [check({ sleep: 1, energy: 1 })] }))).toBe('fatigue');
  });
});

describe('défis', () => {
  test.each(['muscle', 'force', 'poids', 'forme'] as const)('%s : trois défis distincts chaque jour', (objective) => {
    for (let i = 0; i < 60; i++) {
      const date = addDays('2026-12-24', i);
      const recent = [2, 5, 8].map((n) => workout(new Date(dayTime(addDays(date, -n))), [three('25'), three('43')]));
      const list = kinds(base({ workouts: recent }, objective), date);
      expect(new Set(list).size).toBe(3);
    }
  });
  test('la cible suit la séance habituelle sans la dépasser', () => {
    const big = [12, 15, 18, 22].map((d) => workout(day(d), [three('25', 100), three('43', 100), three('27', 100), three('31', 20)], 70));
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      const date = addDays('2026-12-24', i);
      for (const o of ['muscle', 'forme'] as const)
        for (const q of planDay(base({ workouts: big }, o), date).quests) {
          const m = measure(big[0]);
          const max: Partial<Record<string, number>> = { series: m.sets, volume: m.volume, exercices: m.exercises.size, minutes: m.minutes };
          if (max[q.kind]) {
            seen.add(q.kind);
            expect(q.target).toBeLessThanOrEqual(max[q.kind]!);
          }
        }
    }
    expect(seen.size).toBeGreaterThan(1);
  });
  test('la zone courbaturée n’est jamais proposée', () => {
    const only = usual.map((w) => ({ ...w, exercises: [three('25')] }));
    for (let i = 0; i < 7; i++) {
      const date = addDays('2026-12-24', i);
      const x = base({ workouts: only, checks: [check({ date, sore: 3, zones: ['cuisses', 'dos', 'abdos', 'bras'] })] });
      expect(planDay(x, date).quests.some((q) => q.kind === 'zone')).toBe(false);
    }
  });
  test('un objectif de charge en cours passe avant la zone délaissée', () => {
    const goal = { id: 'g', type: 'lift', exerciseId: '32', target: 140, start: 100, createdAt: day(1).getTime(), deadline: null } as const;
    expect(planDay(base({ workouts: usual, goals: [goal] }), TODAY).quests[1]).toMatchObject({ kind: 'objectif', arg: '32' });
  });
});

describe('jetons', () => {
  test('un défi réussi rapporte, et une journée de repos aussi', () => {
    const x = base({ workouts: usual, checks: [check({ sleep: 1, energy: 1 })] });
    const plan = planDay(x, TODAY);
    expect(isRecovery(plan.mode)).toBe(true);
    const at = day(26).getTime();
    const without = computeProgress(usual, x.settings, at, { ...life(x), plans: [] }).earned;
    // Seule la météo du corps est faite.
    expect(computeProgress(usual, x.settings, at, { ...life(x), plans: [plan] }).earned).toBe(without + 5);
  });
  test('un jour sans plan garde les défis d’origine', () => {
    const settings = { weeklyTarget: 3, weeklyTargets: [] };
    expect(computeProgress(usual, settings, day(24).getTime(), life(base())).earned)
      .toBe(computeProgress(usual, settings, day(24).getTime()).earned);
  });
  test('les séries lourdes et longues sont comptées', () => {
    const w = workout(day(22), [ex('25', [[80, 5], [80, 3], [80, 2], [40, 12], [null, 5]])]);
    expect(measure(w)).toMatchObject({ heavy: 2, long: 1 });
  });
});

describe('enregistrement', () => {
  beforeAll(store.loadStore);
  beforeEach(async () => {
    await store.eraseAll();
    await store.flush();
  });
  const today = () => dayKey(Date.now());
  const train = () => {
    store.startEmpty();
    store.addExercises(['25']);
    const e = store.getState().active!.exercises[0];
    for (const s of e.sets) {
      store.updateSet(e.id, s.id, { kg: 60, reps: 10 });
      store.toggleSet(e.id, s.id);
    }
    return store.finishActive()!;
  };
  test('les défis sont figés après la séance : réglages et météo n’y changent plus rien', () => {
    train();
    const kept = store.getState().plans;
    expect(kept).toHaveLength(1);
    store.updateSettings({ objective: 'forme' });
    store.saveCheck({ date: today(), sleep: 1, energy: 1, sore: 1, zones: [] }, false);
    expect(store.getState().plans).toEqual(kept);
    expect(currentPlan(store.getState(), today())).toEqual(kept[0]);
  });
  test('avant la séance, la météo du corps change les défis', () => {
    store.saveCheck({ date: today(), sleep: 1, energy: 1, sore: 1, zones: [] }, false);
    expect(store.getState().plans[0].mode).toBe('fatigue');
    store.saveCheck({ date: today(), sleep: 3, energy: 3, sore: 1, zones: [] }, false);
    expect(store.getState().plans.map((p) => p.mode)).toEqual(['debut']);
  });
  test('l’écran de fin annonce les défis réussis', () => {
    const id = train();
    const s = store.getState();
    const won = unlockedBy(id, s.workouts as Workout[], s.settings, s);
    expect(won!.quests.map((q) => q.id)).toContain(`day:${today()}:seance`);
  });
  test('les défis gardés survivent au redémarrage', async () => {
    train();
    await store.flush();
    const saved = JSON.parse((await AsyncStorage.getItem('sc:core'))!);
    expect(saved.plans).toEqual(store.getState().plans);
  });
});
