/**
 * Défis du jour adaptés : le type de journée, puis trois défis réglés sur l'objectif de la personne,
 * ses dernières séances et sa météo du corps.
 *
 * Garde-fous : un défi ne demande pas plus que la séance habituelle (ou un petit minimum), une journée de récupération ne
 * pousse pas à s'entraîner, et ni le poids ni les repas ne rapportent quoi que ce soit.
 */
import { getExercise, type Zone } from '@/data/catalog';
import { localized } from '@/i18n';

import { addDays, dayKey, daysBetween, dayTime } from './format';
import { hash, isSession, measure, REWARDS, ZONE_QUEST } from './game';
import { goalProgress } from './goals';
import { planFor } from './mood';
import { isPaused } from './pause';
import { isDayOff, plannedOn, type Habits } from './schedule';
import { targetFor } from './targets';
import type {
  BodyWeight, Check, DailyQuest, DayMode, DayPlan, Evening, Goal, Objective, Pause, QuestKind, RestDay, Settings, Workout,
} from './types';
import { weekStart } from './workout';

export type DayInput = {
  workouts: Workout[];
  settings: Pick<Settings, 'objective' | 'weeklyTarget' | 'weeklyTargets'>;
  goals: Goal[]; weights: BodyWeight[]; checks: Check[]; pauses: Pause[]; rests: RestDay[]; evenings: Evening[];
  plans: DayPlan[];
} & Habits;

export const MODE_NOTE: Record<DayMode, string> = localized({
  seance: 'Réglés sur ton objectif et tes dernières séances.',
  debut: 'Pour bien commencer, sans te presser.',
  reprise: 'Content de te revoir : on reprend en douceur.',
  leger: 'Ta météo du corps est mitigée : défis allégés.',
  semaine: 'Objectif de la semaine atteint : place à la récupération.',
  enchaine: 'Tu as enchaîné les jours de séance : place à la récupération.',
  fatigue: 'Ta météo du corps est basse : place à la récupération.',
  prevu: 'Jour de repos prévu : récupère bien.',
  pause: 'Pause protégée : aucun défi, ton streak t’attend.',
});
/** Journées où aucun défi ne demande de s'entraîner. */
export const isRecovery = (mode: DayMode) => ['semaine', 'enchaine', 'fatigue', 'prevu', 'pause'].includes(mode);

const POOLS: Record<Objective | 'bienetre', QuestKind[]> = {
  muscle: ['series', 'exercices', 'volume', 'libre'],
  force: ['lourd', 'series', 'volume'],
  poids: ['minutes', 'cardio', 'longues', 'libre'],
  forme: ['minutes', 'cardio', 'etirement', 'libre', 'exercices'],
  bienetre: ['etirement', 'minutes', 'cardio', 'libre'],
};
/** Séances récentes qui donnent la mesure habituelle, et nombre à partir duquel elle est fiable. */
const RECENT = 6;
const ENOUGH = 3;

const SESSION: DailyQuest = { kind: 'seance', target: 1, coins: 20 };
const quest = (kind: QuestKind, target = 1, coins = 15, arg?: string): DailyQuest => ({ kind, target, coins, ...(arg ? { arg } : null) });
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor((list.length - 1) / 2)] ?? 0;
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function modeOf(x: DayInput, date: string, sessions: Workout[], check?: Check): DayMode {
  if (isPaused(x.pauses, date)) return 'pause';
  const level = check && planFor(check).level;
  if (level === 'court') return 'fatigue';
  if (isDayOff(x, date)) return 'prevu';
  const last = sessions.at(-1);
  if (last && daysBetween(dayKey(last.startedAt), date) >= REWARDS.comebackDays) return 'reprise';
  // Une séance que la personne a prévue passe avant nos propres jours de repos.
  const planned = plannedOn(x, date);
  const week = weekStart(dayTime(date));
  const target = targetFor(x.settings, week);
  if (!planned && sessions.filter((w) => w.startedAt >= week).length >= target) return 'semaine';
  const days = new Set(sessions.map((w) => dayKey(w.startedAt)));
  const row = target >= 5 ? 3 : 2;
  if (!planned && Array.from({ length: row }, (_, i) => addDays(date, -1 - i)).every((d) => days.has(d))) return 'enchaine';
  if (level === 'leger') return 'leger';
  return sessions.length < ENOUGH ? 'debut' : 'seance';
}

/** Cible égale à la séance habituelle ou en dessous. `null` quand le défi n'a pas de sens pour la personne. */
function sized(kind: QuestKind, recent: Workout[], factor: number): DailyQuest | null {
  const usual = (f: (s: ReturnType<typeof measure>) => number) => median(recent.map((w) => f(measure(w)))) * factor;
  switch (kind) {
    case 'series': return quest(kind, clamp(Math.floor(usual((s) => s.sets)), REWARDS.minSets, REWARDS.maxSets));
    case 'exercices': return quest(kind, clamp(Math.floor(usual((s) => s.exercises.size)), 1, 8));
    case 'minutes': return quest(kind, clamp(Math.floor(usual((s) => s.minutes) / 5) * 5, 10, 60));
    case 'cardio': return quest(kind, clamp(Math.floor(usual((s) => s.cardio) / 5) * 5, 10, 30));
    case 'lourd': return quest(kind, clamp(Math.floor(usual((s) => s.heavy)), 3, 5));
    case 'longues': return quest(kind, clamp(Math.floor(usual((s) => s.long)), 3, 9));
    case 'volume': {
      const kg = Math.floor(usual((s) => s.volume) / 100) * 100;
      return kg >= 500 ? quest(kind, kg) : null;
    }
    case 'etirement': return quest(kind, 1, 10);
    default: return quest(kind);
  }
}

/** Le défi personnel : l'exercice d'un objectif de charge en cours, sinon la zone la plus délaissée. */
function focus(x: DayInput, date: string, sessions: Workout[], sore: Zone[]): DailyQuest | null {
  const since = (match: (w: Workout) => boolean) => {
    const w = sessions.findLast(match);
    return w ? daysBetween(dayKey(w.startedAt), date) : Infinity;
  };
  for (const g of x.goals) {
    if (g.type !== 'lift') continue;
    const zone = getExercise(g.exerciseId)?.zone;
    const { reached, late } = goalProgress(g, sessions, x.weights, dayTime(date), x.pauses);
    if (!zone || reached || late || sore.includes(zone)) continue;
    if (since((w) => measure(w).exercises.has(g.exerciseId)) >= 3) return quest('objectif', 1, 15, g.exerciseId);
  }
  const zones = Object.entries(ZONE_QUEST).map(([id, { zones }]) => ({ id, zones }))
    .filter((g) => !g.zones.some((z) => sore.includes(z)))
    // Au-delà de deux semaines, toutes les zones délaissées se valent : le tirage les alterne.
    .map((g) => ({ g, days: Math.min(14, since((w) => g.zones.some((z) => measure(w).zones.has(z)))) }))
    .filter(({ days }) => days >= 4)
    .sort((a, b) => b.days - a.days || hash(`${date}:${a.g.id}`) - hash(`${date}:${b.g.id}`));
  return zones[0] ? quest('zone', 1, 15, zones[0].g.id) : null;
}

/** Défis de `date`, d'après tout ce qui s'est passé avant ce jour et la météo du corps du jour. */
export function planDay(x: DayInput, date: string): DayPlan {
  const sessions = x.workouts
    .filter((w) => dayKey(w.startedAt) < date && isSession(w))
    .sort((a, b) => a.startedAt - b.startedAt);
  const check = x.checks.find((c) => c.date === date);
  const mode = modeOf(x, date, sessions, check);
  const plan = (...quests: DailyQuest[]): DayPlan => ({ date, mode, quests });
  const { objective } = x.settings;
  const timed = objective !== 'muscle' && objective !== 'force';

  if (mode === 'pause') return plan();
  if (isRecovery(mode)) {
    const move = check?.sore === 3 ? 'repos' : hash(`${date}:bouger`) % 2 ? 'marche' : 'repos';
    return plan(quest(move, 1, 5), quest('meteo', 1, 5), quest('soiree', 1, 5));
  }
  if (mode === 'debut' || mode === 'reprise')
    return plan(SESSION, timed ? quest('minutes', 15) : quest('series', 6), mode === 'debut' ? quest('exercices', 2) : quest('etirement', 1, 10));

  // Une séance allégée ne donne pas la mesure habituelle.
  const usual = sessions.filter((w) => !w.eased);
  const recent = (usual.length ? usual : sessions).slice(-RECENT);
  if (mode === 'leger')
    return plan(SESSION, sized(timed ? 'minutes' : 'series', recent, 0.6)!, quest('etirement', 1, 10));

  const mine = focus(x, date, sessions, check?.sore === 3 ? check.zones : []);
  const drawn = [...POOLS[objective]]
    .sort((a, b) => hash(`${date}:${a}`) - hash(`${date}:${b}`))
    .flatMap((kind) => sized(kind, recent, 1) ?? []);
  return plan(SESSION, ...(mine ? [mine] : []), ...drawn.slice(0, mine ? 1 : 2));
}

/**
 * Défis à montrer pour `date`. Ils suivent les réglages et la météo du corps jusqu'à la première séance,
 * le premier repos ou la première soirée du jour, puis ne bougent plus.
 */
export function currentPlan(x: DayInput, date: string): DayPlan {
  const saved = x.plans.find((p) => p.date === date);
  const begun =
    x.workouts.some((w) => dayKey(w.startedAt) === date) || x.rests.some((r) => r.date === date) ||
    x.evenings.some((e) => e.date === date);
  return saved && begun ? saved : planDay(x, date);
}

export const withPlan = (plans: DayPlan[], plan: DayPlan) => [...plans.filter((p) => p.date !== plan.date), plan];
