/**
 * Gamification : XP, jetons, streak, quêtes et badges.
 *
 * Tout est recalculé à partir de l'historique des séances. Rien à synchroniser en plus,
 * et supprimer une séance retire ce qu'elle avait rapporté.
 */
import { exerciseName, getExercise, isMachine, type Zone } from '@/data/catalog';

import { FIRST_COINS, STEP_COINS } from '@/data/firsts';
import { localized, tr } from '@/i18n';

import { betState, levelCoins } from './economy';
import { dayKey, daysBetween, dayTime, num, plural } from './format';
import { trackStates, type StepDone } from './firsts';
import { enduranceSec, isEndurance, sideMeasure } from './measures';
import { weekPaused } from './pause';
import { targetFor } from './targets';
import type {
  Bet, BodyWeight, Bonus, Check, DailyQuest, DayPlan, Evening, Pause, Purchase, QuestKind, RestDay, Settings, Workout,
} from './types';
import { nextWeek, weekStart, workoutVolume, workSets } from './workout';

export const REWARDS = {
  /** Une séance compte à partir de ce nombre de séries validées. */
  minSets: 3,
  /** Un effort long compte aussi, même en une seule série. */
  minEnduranceSec: 600,
  xp: { session: 50, exercise: 10, set: 2, record: 25, max: 500 },
  coins: { session: 20, exercise: 5, record: 10, comeback: 60, rest: 5 },
  /** Jours sans séance à partir desquels un retour est fêté. */
  comebackDays: 8,
  /** Jours de repos récompensés par semaine. */
  maxRests: 3,
  /** Au-delà, les exercices et séries supplémentaires ne rapportent plus rien. */
  maxExercises: 10,
  maxSets: 30,
};

export type Gain = { xp: number; coins: number; records: number; comeback: boolean };

/** Ce que la personne a fait en dehors des séances et qui compte dans le jeu. */
export type Life = {
  pauses: Pause[]; purchases: Purchase[]; bets: Bet[]; rests: RestDay[]; bonuses: Bonus[]; steps: StepDone[]; weights: BodyWeight[];
  checks: Check[]; evenings: Evening[];
  /** Défis adaptés, jour par jour. Un jour sans plan garde les défis d'origine. */
  plans: DayPlan[];
};
const NO_LIFE: Life = {
  pauses: [], purchases: [], bets: [], rests: [], bonuses: [], steps: [], weights: [], checks: [], evenings: [], plans: [],
};

/** Une séance compte à partir de trois séries validées. */
export const isSession = (w: Workout) =>
  w.exercises.reduce((n, e) => n + workSets(e).length, 0) >= REWARDS.minSets || enduranceSec(w) >= REWARDS.minEnduranceSec;

type Stats = {
  sessions: number; sets: number; exercises: Set<string>; zones: Set<Zone>;
  minutes: number; volume: number; records: number; stretches: number; free: number;
  /** Minutes de cardio, séries chargées de 3 à 6 répétitions, séries de 12 répétitions ou plus. */
  cardio: number; heavy: number; long: number;
};
const emptyStats = (): Stats => ({
  sessions: 0, sets: 0, exercises: new Set(), zones: new Set(),
  minutes: 0, volume: 0, records: 0, stretches: 0, free: 0, cardio: 0, heavy: 0, long: 0,
});

type QuestDef = { id: string; label: string; target: number; coins: number; value: (s: Stats) => number };

const zone = (id: string, label: string, zones: Zone[]): QuestDef => ({
  id, label, target: 1, coins: 15, value: (s) => (zones.some((z) => s.zones.has(z)) ? 1 : 0),
});

const DAILY_MAIN: QuestDef = localized({
  id: 'seance', label: 'Terminer une séance', target: 1, coins: 20, value: (s) => s.sessions,
}, ['label']);
const DAILY_POOL: QuestDef[] = localized([
  { id: 'series', label: 'Valider 12 séries', target: 12, coins: 15, value: (s) => s.sets },
  { id: 'exercices', label: 'Faire 4 exercices différents', target: 4, coins: 15, value: (s) => s.exercises.size },
  { id: 'minutes', label: "S'entraîner 30 minutes", target: 30, coins: 15, value: (s) => s.minutes },
  { id: 'volume', label: 'Soulever 2 000 kg au total', target: 2000, coins: 20, value: (s) => s.volume },
  { id: 'etirement', label: 'Faire un étirement', target: 1, coins: 10, value: (s) => s.stretches },
  { id: 'libre', label: 'Faire 2 exercices sans machine', target: 2, coins: 15, value: (s) => s.free },
  zone('jambes', 'Travailler les jambes', ['cuisses', 'mollets']),
  zone('dos', 'Travailler le dos', ['dos']),
  zone('abdos', 'Travailler les abdos', ['abdos']),
  zone('haut', 'Travailler les pectoraux ou les épaules', ['pectoraux', 'epaules']),
], ['label']);
const WEEKLY_POOL: QuestDef[] = localized([
  { id: 'series', label: 'Valider 40 séries', target: 40, coins: 60, value: (s) => s.sets },
  { id: 'zones', label: 'Travailler 4 zones du corps', target: 4, coins: 60, value: (s) => s.zones.size },
  { id: 'minutes', label: "S'entraîner 2 heures", target: 120, coins: 60, value: (s) => s.minutes },
  { id: 'record', label: 'Battre un record', target: 1, coins: 60, value: (s) => s.records },
  { id: 'exercices', label: 'Faire 12 exercices différents', target: 12, coins: 60, value: (s) => s.exercises.size },
], ['label']);
const MONTHLY: QuestDef[] = localized([
  { id: 'seances', label: 'Terminer 12 séances', target: 12, coins: 250, value: (s) => s.sessions },
  { id: 'volume', label: 'Soulever 40 tonnes', target: 40000, coins: 250, value: (s) => s.volume },
  { id: 'minutes', label: "S'entraîner 10 heures", target: 600, coins: 250, value: (s) => s.minutes },
], ['label']);

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 13;
  return Math.imul(h, 1540483477) >>> 0;
}
/** Tirage stable : la même période donne toujours les mêmes quêtes. */
function draw(pool: QuestDef[], count: number, seed: string): QuestDef[] {
  return pool
    .map((q) => ({ q, r: hash(`${seed}:${q.id}`) }))
    .sort((a, b) => a.r - b.r)
    .slice(0, count)
    .map(({ q }) => q);
}

export type Period = 'day' | 'week' | 'month';
export type Quest = {
  id: string; period: Period; label: string; target: number; current: number; coins: number; done: boolean;
};

export type BadgeKind = 'sessions' | 'streak' | 'volume' | 'exercises' | 'records';
export type Badge = {
  id: string; kind: BadgeKind; label: string; target: number; current: number; coins: number; done: boolean;
};
const BADGES: { kind: BadgeKind; steps: number[]; label: (n: number) => string }[] = [
  { kind: 'sessions', steps: [1, 10, 25, 50, 100, 250], label: (n) => (n === 1 ? tr('Première séance') : tr('{0} séances', n)) },
  { kind: 'streak', steps: [2, 4, 8, 12, 26, 52], label: (n) => tr('Streak de {0} semaines', n) },
  { kind: 'volume', steps: [10, 50, 100, 250, 500, 1000], label: (n) => tr('{0} tonnes soulevées', n) },
  { kind: 'exercises', steps: [10, 25, 50, 100], label: (n) => tr('{0} exercices différents', n) },
  { kind: 'records', steps: [1, 10, 25, 50], label: (n) => (n === 1 ? tr('Premier record') : tr('{0} records', n)) },
];

export type Progress = {
  xp: number;
  /** Jetons disponibles : gagnés, moins les achats et les mises. */
  coins: number;
  earned: number;
  shields: number;
  level: number;
  /** XP acquise dans le niveau en cours, et XP nécessaire pour le terminer. */
  levelXp: number;
  levelSpan: number;
  streak: number;
  bestStreak: number;
  week: { done: number; target: number };
  quests: Quest[];
  badges: Badge[];
  gains: Map<string, Gain>;
};

/** Le niveau n demande n × 150 XP : les premiers viennent vite, les suivants se méritent. */
export function levelFor(xp: number) {
  let level = 1;
  let left = xp;
  while (left >= level * 150) left -= level++ * 150;
  return { level, levelXp: left, levelSpan: level * 150 };
}

function addTo(s: Stats, w: Workout, records: number) {
  if (isSession(w)) s.sessions++;
  s.minutes += Math.floor((w.endedAt - w.startedAt) / 60000);
  s.volume += workoutVolume(w);
  s.records += records;
  s.cardio += enduranceSec(w) / 60;
  for (const e of w.exercises) {
    const count = workSets(e).length;
    if (!count) continue;
    const info = getExercise(e.exerciseId);
    s.sets += count;
    if (e.mode === 'reps' && !isEndurance(e.exerciseId))
      for (const { kg, reps } of workSets(e)) {
        if ((kg ?? 0) > 0 && reps! >= 3 && reps! <= 6) s.heavy++;
        if (reps! >= 12) s.long++;
      }
    if (info && !s.exercises.has(info.id)) {
      if (info.stretch) s.stretches++;
      else if (!isMachine(info)) s.free++;
    }
    s.exercises.add(e.exerciseId);
    if (info && !info.stretch) s.zones.add(info.zone);
  }
}

/** Ce que contient une seule séance. */
export function measure(w: Workout): Stats {
  const s = emptyStats();
  addTo(s, w, 0);
  return s;
}

const bucket = <K,>(map: Map<K, Stats>, key: K) => {
  let s = map.get(key);
  if (!s) map.set(key, (s = emptyStats()));
  return s;
};

const monthKey = (day: string) => day.slice(0, 7);

function questsFor(period: Period, key: string, stats: Stats, weeklyTarget: number): Quest[] {
  const defs =
    period === 'day'
      ? [DAILY_MAIN, ...draw(DAILY_POOL, 2, key)]
      : period === 'week'
        ? [
            {
              id: 'objectif', label: tr('Atteindre ton objectif hebdomadaire'), target: weeklyTarget, coins: 100,
              value: (s: Stats) => s.sessions,
            },
            ...draw(WEEKLY_POOL, 2, key),
          ]
        : draw(MONTHLY, 1, key);
  return defs.map((q) => {
    const value = q.value(stats);
    return {
      id: `${period}:${key}:${q.id}`, period, label: q.label, target: q.target, coins: q.coins,
      current: Math.min(q.target, value), done: value >= q.target,
    };
  });
}

/** Zones proposées ensemble dans un défi. */
export const ZONE_QUEST: Record<string, { label: string; zones: Zone[] }> = localized({
  jambes: { label: 'Travailler les jambes', zones: ['cuisses', 'mollets'] },
  dos: { label: 'Travailler le dos', zones: ['dos'] },
  abdos: { label: 'Travailler les abdos', zones: ['abdos'] },
  haut: { label: 'Travailler les pectoraux ou les épaules', zones: ['pectoraux', 'epaules'] },
  bras: { label: 'Travailler les bras', zones: ['bras'] },
}, ['label']);

/** Texte et avancement d'un défi adapté. */
function readDaily(q: DailyQuest, date: string, s: Stats, life: Life): { label: string; value: number } {
  const n = q.target;
  const rest = life.rests.find((x) => x.date === date);
  const flag = (x: unknown) => (x ? 1 : 0);
  switch (q.kind) {
    case 'seance': return { label: tr('Terminer une séance'), value: s.sessions };
    case 'series': return { label: tr('Valider {0}', plural(n, 'série')), value: s.sets };
    case 'exercices': return { label: n > 1 ? tr('Faire {0} exercices différents', n) : tr('Faire un exercice'), value: s.exercises.size };
    case 'minutes': return { label: tr('S\'entraîner {0} minutes', n), value: s.minutes };
    case 'volume': return { label: tr('Soulever {0} kg au total', num(n)), value: s.volume };
    case 'etirement': return { label: tr('Faire un étirement'), value: s.stretches };
    case 'libre': return { label: tr('Faire un exercice sans machine'), value: s.free };
    case 'cardio': return { label: tr('Faire {0} minutes de cardio', n), value: s.cardio };
    case 'lourd': return { label: tr('Faire {0} séries de 3 à 6 répétitions', n), value: s.heavy };
    case 'longues': return { label: tr('Faire {0} séries de 12 répétitions ou plus', n), value: s.long };
    case 'zone': {
      const z = ZONE_QUEST[q.arg ?? ''];
      return { label: z?.label ?? tr('Travailler une zone'), value: flag(z?.zones.some((x) => s.zones.has(x))) };
    }
    case 'objectif':
      return { label: tr('Avancer vers ton objectif : {0}', exerciseName(q.arg ?? '')), value: flag(s.exercises.has(q.arg ?? '')) };
    case 'repos': return { label: tr('Noter ton jour de repos'), value: flag(rest) };
    case 'marche': return { label: tr('Marcher 30 minutes, à ton allure'), value: flag(rest?.kind === 'marche') };
    case 'meteo': return { label: tr('Répondre à la météo du corps'), value: flag(life.checks.some((x) => x.date === date)) };
    case 'soiree': return { label: tr('Faire ta soirée de récupération'), value: flag(life.evenings.some((x) => x.date === date)) };
  }
}

function dailyQuests(date: string, stats: Stats, plan: DayPlan | undefined, life: Life): Quest[] {
  if (!plan) return questsFor('day', date, stats, 0);
  return plan.quests.map((q) => {
    const { label, value } = readDaily(q, date, stats, life);
    return {
      id: `day:${date}:${q.kind}${q.arg ? `-${q.arg}` : ''}`, period: 'day', label, target: q.target, coins: q.coins,
      current: Math.min(q.target, value), done: value >= q.target,
    };
  });
}

/**
 * Semaines d'affilée où l'objectif est atteint. Les jours de repos ne cassent pas la série, une semaine
 * de pause ne compte ni pour ni contre, et la semaine en cours n'est jugée qu'une fois finie.
 * Un bouclier acheté avant la fin d'une semaine manquée est utilisé à sa place.
 */
function streaks(
  weeks: Map<number, Stats>, settings: Pick<Settings, 'weeklyTarget' | 'weeklyTargets'>, life: Life,
  current: number, today: string,
) {
  const bought = life.purchases.filter((x) => x.item === 'bouclier').map((x) => x.at).sort((a, b) => a - b);
  let used = 0;
  let streak = 0;
  let bestStreak = 0;
  for (let k = Math.min(current, ...weeks.keys()); k <= current; k = nextWeek(k)) {
    if ((weeks.get(k)?.sessions ?? 0) >= targetFor(settings, k)) bestStreak = Math.max(bestStreak, ++streak);
    else if (k < current && streak && !weekPaused(life.pauses, k, today)) {
      if (bought.filter((at) => at < nextWeek(k)).length > used) used++;
      else streak = 0;
    }
  }
  return { streak, bestStreak, shields: bought.length - used };
}

/** Un jour de repos rapporte seulement sans séance ce jour-là, et trois fois par semaine au plus. */
function paidRests(rests: RestDay[], trained: (date: string) => boolean): string[] {
  const perWeek = new Map<number, number>();
  return [...new Set(rests.map((x) => x.date))].sort().filter((date) => {
    if (trained(date)) return false;
    const k = weekStart(dayTime(date));
    perWeek.set(k, (perWeek.get(k) ?? 0) + 1);
    return perWeek.get(k)! <= REWARDS.maxRests;
  });
}
const restId = (date: string) => `repos:${date}`;

/** Défis qui se prouvent par une donnée gardée sur le téléphone : météo du corps, soirée, jour de repos. */
const PRIVATE_QUESTS: QuestKind[] = ['meteo', 'soiree', 'repos', 'marche'];
/**
 * Jetons gagnés grâce à des données qui ne quittent pas le téléphone. La sauvegarde du compte envoie ces gains, sans dire ce qui a été
 * répondu. Ils portent l'identifiant du défi, pour ne pas compter deux fois là où la preuve existe.
 */
export function privateGains(workouts: Workout[], life: Life): Bonus[] {
  const trained = new Set(workouts.filter(isSession).map((w) => dayKey(w.startedAt)));
  const quests = life.plans.flatMap((plan) =>
    dailyQuests(plan.date, emptyStats(), { ...plan, quests: plan.quests.filter((q) => PRIVATE_QUESTS.includes(q.kind)) }, life)
      .filter((q) => q.done).map((q) => ({ id: q.id, coins: q.coins, at: dayTime(plan.date) })));
  const rests = paidRests(life.rests, (d) => trained.has(d)).map((d) => ({ id: restId(d), coins: REWARDS.coins.rest, at: dayTime(d) }));
  return [...quests, ...rests];
}

export function computeProgress(
  workouts: Workout[],
  settings: Pick<Settings, 'weeklyTarget' | 'weeklyTargets'>,
  now: number,
  life: Life = NO_LIFE,
): Progress {
  const gains = new Map<string, Gain>();
  const days = new Map<string, Stats>();
  const weeks = new Map<number, Stats>();
  const months = new Map<string, Stats>();
  const total = emptyStats();
  const best = new Map<string, { kg: number; reps: number; seconds: number }>();
  let xp = 0;
  let coins = 0;
  let last: string | null = null;

  for (const w of [...workouts].sort((a, b) => a.startedAt - b.startedAt)) {
    let records = 0;
    let sets = 0;
    const seen = new Set<string>();
    for (const e of w.exercises) {
      const done = workSets(e);
      if (!done.length) continue;
      sets += done.length;
      seen.add(e.exerciseId);
    }
    for (const id of seen) {
      const top = { kg: 0, reps: 0, seconds: 0 };
      for (const e of w.exercises)
        if (e.exerciseId === id)
          for (const s of workSets(e)) {
            if (sideMeasure(id, e.mode) === 'kg') top.kg = Math.max(top.kg, s.kg ?? 0);
            top.reps = Math.max(top.reps, s.reps ?? 0);
            top.seconds = Math.max(top.seconds, s.seconds ?? 0);
          }
      const prev = best.get(id);
      if (prev) {
        // Un exercice rapporte au plus un record par séance.
        if (top.kg > prev.kg || (!top.kg && !prev.kg && top.reps > prev.reps) || top.seconds > prev.seconds)
          records++;
      }
      best.set(id, {
        kg: Math.max(top.kg, prev?.kg ?? 0),
        reps: Math.max(top.reps, prev?.reps ?? 0),
        seconds: Math.max(top.seconds, prev?.seconds ?? 0),
      });
    }
    const counted = isSession(w);
    const exercises = Math.min(seen.size, REWARDS.maxExercises);
    const r = REWARDS;
    const today = dayKey(w.startedAt);
    const comeback = counted && last !== null && daysBetween(last, today) >= r.comebackDays;
    if (counted) last = today;
    const gain: Gain = counted
      ? {
          records, comeback,
          xp: Math.min(
            r.xp.max,
            r.xp.session + exercises * r.xp.exercise + Math.min(sets, r.maxSets) * r.xp.set + records * r.xp.record,
          ),
          coins: r.coins.session + exercises * r.coins.exercise + records * r.coins.record +
            (comeback ? r.coins.comeback : 0),
        }
      : { records, comeback, xp: 0, coins: 0 };
    gains.set(w.id, gain);
    xp += gain.xp;
    coins += gain.coins;
    const day = dayKey(w.startedAt);
    for (const s of [
      bucket(days, day), bucket(weeks, weekStart(w.startedAt)), bucket(months, monthKey(day)), total,
    ])
      addTo(s, w, gain.records);
  }

  const current = weekStart(now);
  const { streak, bestStreak, shields } = streaks(weeks, settings, life, current, dayKey(now));

  const today = dayKey(now);
  const plans = new Map(life.plans.map((x) => [x.date, x]));
  const daily = (date: string) => dailyQuests(date, days.get(date) ?? emptyStats(), plans.get(date), life);
  const all = [
    ...[...new Set([...days.keys(), ...life.plans.map((x) => x.date)])].flatMap(daily),
    ...[...weeks].flatMap(([k, s]) => questsFor('week', dayKey(k), s, targetFor(settings, k))),
    ...[...months].flatMap(([k, s]) => questsFor('month', k, s, 0)),
  ];
  coins += all.reduce((n, q) => n + (q.done ? q.coins : 0), 0);

  const values: Record<BadgeKind, number> = {
    sessions: total.sessions, streak: bestStreak, volume: Math.floor(total.volume / 1000),
    exercises: total.exercises.size, records: total.records,
  };
  const badges = BADGES.flatMap(({ kind, steps, label }) =>
    steps.map((target, i) => ({
      id: `${kind}-${target}`, kind, label: label(target), target, coins: 50 * (i + 1),
      current: Math.min(target, values[kind]), done: values[kind] >= target,
    })),
  );
  coins += badges.reduce((n, b) => n + (b.done ? b.coins : 0), 0);

  for (const t of trackStates(workouts, life.weights, life.steps))
    coins += t.done.filter(Boolean).length * STEP_COINS + (t.finished ? FIRST_COINS : 0);
  const rests = paidRests(life.rests, (d) => !!days.get(d)?.sessions).map(restId);
  // Un gain revenu du compte ne s'ajoute pas à celui que ce téléphone sait déjà prouver.
  const proven = new Set([...rests, ...all.filter((q) => q.done).map((q) => q.id)]);
  coins += rests.length * REWARDS.coins.rest + life.bonuses.reduce((n, b) => n + (proven.has(b.id) ? 0 : b.coins), 0);

  const level = levelFor(xp);
  coins += levelCoins(level.level);

  const spent = life.purchases.reduce((n, x) => n + x.price, 0);
  const bets = life.bets.reduce((n, b) => {
    const { status } = betState(b, workouts.filter(isSession), life.pauses, today);
    return n + (status === 'won' ? b.amount : -b.amount);
  }, 0);

  const weekTarget = targetFor(settings, current);
  return {
    xp, coins: Math.max(0, coins - spent + bets), earned: coins, shields, ...level, streak, bestStreak,
    week: { done: weeks.get(current)?.sessions ?? 0, target: weekTarget },
    quests: [
      ...daily(today),
      ...questsFor('week', dayKey(current), weeks.get(current) ?? emptyStats(), weekTarget),
      ...questsFor('month', monthKey(today), months.get(monthKey(today)) ?? emptyStats(), 0),
    ],
    badges, gains,
  };
}

/** Ce que la séance `id` a débloqué : quêtes, badges et passage de niveau. */
export function unlockedBy(id: string, workouts: Workout[], settings: Settings, life: Life = NO_LIFE) {
  const w = workouts.find((x) => x.id === id);
  if (!w) return null;
  const upTo = workouts.filter((x) => x.startedAt <= w.startedAt);
  const after = computeProgress(upTo, settings, w.startedAt, life);
  const before = computeProgress(upTo.filter((x) => x.id !== id), settings, w.startedAt, life);
  const had = new Set([...before.quests, ...before.badges].filter((x) => x.done).map((x) => x.id));
  return {
    gain: after.gains.get(id)!,
    coins: after.earned - before.earned,
    quests: after.quests.filter((q) => q.done && !had.has(q.id)),
    badges: after.badges.filter((b) => b.done && !had.has(b.id)),
    levelUp: after.level > before.level ? after.level : null,
    /** Une grosse première séance peut faire passer deux niveaux. */
    levelFrom: before.level,
    streak: after.streak > before.streak ? after.streak : null,
  };
}
