/**
 * Sauvegarde sur le compte de ce que les séances ne suffisent pas à recalculer : achats, bonus, programmes, objectifs et réglages
 * d'entraînement. Tout est pur ici ; l'envoi est dans `backup-sync.ts`.
 *
 * Ne partent jamais : pesées et objectif de poids de corps, tour de taille, météo du corps, notes du soir, jours de repos, repas,
 * compléments, photos, mesures de la montre. Les jetons que ces données ont rapportés partent, eux, sous forme de bonus.
 */
import type { State } from '@/store/store';

import type { StepDone } from './firsts';
import { hash, privateGains } from './game';
import type { Bet, Bonus, DayMode, DayPlan, Goal, Pause, Purchase, Routine, Season, Settings, TrainingDay } from './types';

type SavedSettings = Pick<Settings, 'objective' | 'weeklyTarget' | 'weeklyTargets' | 'barKg' | 'plates'>;
export type Backup = {
  purchases: Purchase[]; bonuses: Bonus[]; bets: Bet[]; plans: DayPlan[]; steps: StepDone[]; pauses: Pause[];
  routines: Routine[]; goals: Goal[]; favorites: string[]; schedule: TrainingDay[]; seasons: Season[]; settings: SavedSettings;
};
export type BackupSource = Pick<State,
  'purchases' | 'bonuses' | 'bets' | 'plans' | 'steps' | 'pauses' | 'routines' | 'goals' | 'favorites' | 'schedule' | 'seasons' | 'settings' |
  'workouts' | 'rests' | 'checks' | 'evenings'>;

/** Ce qui distingue deux éléments d'une même liste. */
const KEYS = {
  purchases: (x: Purchase) => x.id, bonuses: (x: Bonus) => x.id, bets: (x: Bet) => x.id, plans: (x: DayPlan) => x.date,
  steps: (x: StepDone) => x.id, pauses: (x: Pause) => x.id, routines: (x: Routine) => x.id, goals: (x: Goal) => x.id,
  favorites: (x: string) => x, schedule: (x: TrainingDay) => String(x.weekday), seasons: (x: Season) => x.id,
};
type ListName = keyof typeof KEYS;
const LISTS = Object.keys(KEYS) as ListName[];
/** Rien ne s'y efface : on réunit toujours les deux côtés. */
const GROWING: ListName[] = ['purchases', 'bonuses', 'bets', 'plans'];

/** Le type de journée peut trahir la météo du corps : il part sans elle. */
const MODES: Partial<Record<DayMode, DayMode>> = { fatigue: 'semaine', leger: 'seance' };
const isPrivate = (g: Goal) => g.type === 'bodyweight';

export function snapshot(s: BackupSource): Backup {
  const { objective, weeklyTarget, weeklyTargets, barKg, plates } = s.settings;
  const known = new Set(s.bonuses.map((b) => b.id));
  const life = {
    pauses: [], purchases: [], bets: [], bonuses: [], steps: [], weights: [], rests: s.rests, checks: s.checks, evenings: s.evenings, plans: s.plans,
  };
  return {
    purchases: s.purchases, bets: s.bets, steps: s.steps, pauses: s.pauses, routines: s.routines, favorites: s.favorites,
    schedule: s.schedule, seasons: s.seasons,
    bonuses: [...s.bonuses, ...privateGains(s.workouts, life).filter((b) => !known.has(b.id))],
    plans: s.plans.map((p) => ({ ...p, mode: MODES[p.mode] ?? p.mode })),
    goals: s.goals.filter((g) => !isPrivate(g)),
    settings: { objective, weeklyTarget, weeklyTargets, barKg, plates },
  };
}

/** Écriture stable : la base ne garde pas l'ordre des champs, et l'ordre des listes sans rang ne compte pas. */
function stable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stable).join()}]`;
  if (!x || typeof x !== 'object') return JSON.stringify(x) ?? 'null';
  return `{${Object.entries(x).filter(([, v]) => v !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}:${stable(v)}`).join()}}`;
}
export function backupHash(b: Backup): string {
  const text = LISTS.map((n) => {
    const rows = (b[n] as unknown[]).map(stable);
    return n === 'routines' || n === 'favorites' ? rows.join() : rows.sort().join();
  }).join('|') + stable(b.settings);
  return `${text.length}:${hash(text)}`;
}

const list = (b: Partial<Record<ListName, unknown>>, n: ListName) => (Array.isArray(b[n]) ? (b[n] as never[]) : []);
const keyOf = (n: ListName) => KEYS[n] as (x: never) => string;

/** Données lues en ligne : une liste absente, par exemple d'une version plus ancienne, devient vide. */
export function readBackup(raw: unknown): Backup | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Partial<Backup>;
  if (!r.settings || typeof r.settings !== 'object') return null;
  return { ...Object.fromEntries(LISTS.map((n) => [n, list(r, n)])), settings: r.settings } as Backup;
}

export const savedKeys = (b: Backup) => LISTS.flatMap((n) => list(b, n).map((x) => `${n}:${keyOf(n)(x)}`));

/** Retire ce qui est à l'abri sur le compte précédent. Ce qui n'a pas encore été envoyé reste sur le téléphone. */
export function withoutSaved(s: BackupSource, saved: string[]): Partial<BackupSource> {
  const gone = new Set(saved);
  return Object.fromEntries(LISTS.map((n) => [n, list(s, n).filter((x) => !gone.has(`${n}:${keyOf(n)(x)}`))]));
}

function union<T>(front: T[], back: T[], key: (x: T) => string): T[] {
  const seen = new Set(front.map(key));
  return [...front, ...back.filter((x) => !seen.has(key(x)))];
}

/**
 * Réunit le téléphone et le compte.
 * - Première fois : tout est réuni, et le compte décide en cas de désaccord.
 * - Ensuite : sans changement local à envoyer, les listes du compte remplacent celles d'ici, suppressions comprises. Sinon (`mine`)
 *   rien n'est perdu, et ce téléphone décide.
 */
export function mergeBackup(s: BackupSource, remote: Backup, { first, mine }: { first: boolean; mine: boolean }): Partial<BackupSource> {
  const local = mine && !first;
  const out = Object.fromEntries(LISTS.map((n) => {
    const [here, there] = [list(s, n), list(remote, n)];
    if (!first && !mine && !GROWING.includes(n)) return [n, there];
    return [n, local ? union(here, there, keyOf(n)) : union(there, here, keyOf(n))];
  })) as unknown as Omit<Backup, 'settings'>;
  // Le type de journée complet n'existe que sur ce téléphone.
  const modes = new Map(s.plans.map((p) => [p.date, p]));
  const plans = out.plans.map((p) => {
    const here = modes.get(p.date);
    return here && stable(here.quests) === stable(p.quests) ? here : p;
  }).sort((a, b) => a.date.localeCompare(b.date));
  const goals = union(out.goals, s.goals.filter(isPrivate), KEYS.goals).sort((a, b) => b.createdAt - a.createdAt);
  return {
    ...out, plans, goals,
    purchases: [...out.purchases].sort((a, b) => a.at - b.at),
    settings: local ? s.settings : { ...s.settings, ...remote.settings },
  };
}
