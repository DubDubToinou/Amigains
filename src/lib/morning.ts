import { OBJECTIVES, PROGRAMS } from '@/data/programs';

import { currentPlan, isRecovery, type DayInput } from './daily';
import { addDays, dayKey, daysBetween, plural } from './format';
import { computeProgress, isSession, type Life } from './game';
import { planFor } from './mood';
import { profileOf, type Profile } from './profile';
import { SEASON_WEEKS, seasonWeek } from './season';
import { plannedOn, timeLabel, usualTime, type PlannedSession } from './schedule';
import type { DayMode, HealthDay, Routine, Season, Settings, TimeOfDay } from './types';
import { weekStart } from './workout';

/** Tout ce que le bilan regarde. Rien n'est lu ailleurs : on peut calculer un matin à venir. */
export type MorningData = DayInput & Life & { settings: Settings; routines: Routine[]; seasons: Season[]; health: HealthDay[] };

export type DayKind = 'seance' | 'repos' | 'reprise' | 'fait' | 'pause';

/** Ce que le bouton de l'écran ouvre. */
export type MorningAction =
  | { type: 'program'; id: string } | { type: 'routine'; id: string }
  | { type: 'open'; to: '/season' | '/comeback' | '/rest-day' | '/evening' | '/pause'; label: string };

export type Morning = {
  kind: DayKind;
  profile: Profile;
  /** Objectif du jour, puis comment s'y prendre. */
  goal: string;
  advice: string;
  /** Où en est la semaine. */
  state: string;
  /** Habitudes remarquées. Elles peuvent s'afficher sur un écran verrouillé : aucune donnée de santé. */
  habits: string[];
  /** Forme du jour (sommeil, énergie, courbatures) : montrée dans l'app seulement. */
  body: string | null;
  action: MorningAction;
  /** Heure prévue de la séance, s'il y en a une. */
  time: TimeOfDay | null;
};

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
/** Nombre de semaines observées, et de présences pour parler d'une habitude. */
const [WATCHED, HABIT] = [8, 4];

type Facts = { today: string; days: Set<string>; done: number; target: number; left: number; daysLeft: number; usual: number; away: number | null };

function facts(d: MorningData, now: number): Facts {
  const today = dayKey(now);
  const past = d.workouts.filter((w) => w.startedAt <= now);
  const days = new Set(past.filter(isSession).map((w) => dayKey(w.startedAt)));
  const { done, target } = computeProgress(past, d.settings, now, d).week;
  const last = [...days].sort().at(-1);
  return {
    today, days, done, target, left: Math.max(0, target - done),
    daysLeft: 7 - daysBetween(dayKey(weekStart(now)), today),
    usual: Array.from({ length: WATCHED }, (_, i) => addDays(today, -7 * (i + 1))).filter((x) => days.has(x)).length,
    away: last ? daysBetween(last, today) : null,
  };
}

/** Le type de journée vient des défis du jour : le bilan et les défis disent toujours la même chose. */
function kindOf(d: MorningData, f: Facts, planned: PlannedSession | null): { kind: DayKind; mode: DayMode } {
  const { mode } = currentPlan(d, f.today);
  const kind = mode === 'pause' ? 'pause' : f.away === 0 ? 'fait' : mode === 'reprise' ? 'reprise'
    // Une heure choisie pour aujourd'hui vaut décision : la séance reste, allégée si la forme est basse.
    : isRecovery(mode) && !planned?.chosen ? 'repos' : 'seance';
  return { kind, mode };
}

const count = (n: number) => plural(n, 'séance');

/** Séance conseillée : la saison en cours, sinon le programme laissé de côté depuis le plus longtemps. */
function nextSession(d: MorningData, now: number, planned: PlannedSession | null): { name: string; action: MorningAction; picked?: boolean } {
  const { pick } = planned ?? {};
  if (pick?.type === 'routine') {
    const r = d.routines.find((x) => x.id === pick.id && x.exercises.length);
    if (r) return { name: r.name, action: pick, picked: true };
  }
  if (pick?.type === 'program') {
    const p = PROGRAMS.find((x) => x.id === pick.id);
    if (p) return { name: p.name, action: pick, picked: true };
  }
  const season = d.seasons.find((s) => !s.endedAt);
  if (season) {
    const week = seasonWeek(season, now);
    const name = `Saison, semaine ${week}`;
    if (week <= SEASON_WEEKS && !d.workouts.some((w) => w.title === name && w.startedAt >= season.start))
      return { name, action: { type: 'open', to: '/season', label: 'Voir ma saison' } };
  }
  const lastTime = (name: string) => d.workouts.find((w) => w.title === name)?.startedAt ?? 0;
  const oldest = <T extends { id: string; name: string }>(list: T[]) => list.reduce((a, b) => (lastTime(b.name) < lastTime(a.name) ? b : a));
  const routines = d.routines.filter((r) => r.exercises.length);
  if (routines.length) {
    const r = oldest(routines);
    return { name: r.name, action: { type: 'routine', id: r.id } };
  }
  const { objective, weeklyTarget } = d.settings;
  const home = d.workouts.find((w) => PROGRAMS.some((p) => p.name === w.title))?.title === 'Maison sans matériel';
  const ids =
    home || objective === 'bienetre' ? ['maison']
      : objective === 'force' ? ['force-a', 'force-b']
        // Trois séances partagées demandent d'y aller souvent et d'avoir déjà quelques repères.
        : objective === 'muscle' && weeklyTarget >= 3 && d.workouts.length >= 6 ? ['push', 'pull', 'legs']
          : ['full-body-machines'];
  const p = oldest(PROGRAMS.filter((x) => ids.includes(x.id)));
  return { name: p.name, action: { type: 'program', id: p.id } };
}

const REST_DAY: MorningAction = { type: 'open', to: '/rest-day', label: 'Noter mon repos' };
const EVENING: MorningAction = { type: 'open', to: '/evening', label: 'Préparer ma soirée' };

function goalOf(d: MorningData, kind: DayKind, mode: DayMode, profile: Profile, now: number, planned: PlannedSession | null): Pick<Morning, 'goal' | 'advice' | 'action'> {
  switch (kind) {
    case 'pause':
      return { goal: 'Souffler', advice: 'Ta pause est protégée, rien n’est perdu.', action: { type: 'open', to: '/pause', label: 'Voir ma pause' } };
    case 'fait':
      return { goal: 'Savourer', advice: 'Ta séance est faite. Mange bien, bois, et couche-toi tôt.', action: EVENING };
    case 'reprise':
      return {
        goal: 'Une séance courte', advice: 'Trois exercices, un peu plus légers. Venir suffit.',
        action: { type: 'open', to: '/comeback', label: 'Voir ma séance de retour' },
      };
    case 'repos':
      return {
        musculation: { goal: 'Récupérer', advice: 'C’est au repos que le muscle se construit. Marche ou étire-toi dix minutes.', action: REST_DAY },
        fitness: { goal: 'Marcher 20 minutes', advice: 'À ton allure, dehors si tu peux.', action: REST_DAY },
        bienetre: { goal: 'Souffler 3 minutes', advice: 'Quelques respirations lentes, ce soir ou maintenant.', action: EVENING },
      }[profile];
    case 'seance': {
      const { name, action, picked } = nextSession(d, now, planned);
      const o = OBJECTIVES[d.settings.objective];
      const season = action.type === 'open';
      if (mode === 'leger' || mode === 'fatigue') return { goal: picked || profile === 'musculation' ? name : 'Bouger en douceur', advice: 'Version allégée aujourd’hui : moins de séries, même plaisir.', action };
      if (picked && profile !== 'musculation') return { goal: name, advice: profile === 'fitness' ? 'À un rythme où tu peux encore parler.' : 'Sans forcer ni chercher la performance.', action };
      return {
        musculation: { goal: name, advice: season ? 'Tes charges sont prêtes dans ta saison.' : `${o.sets} séries de ${o.reps} par exercice, avec un geste propre.`, action },
        fitness: { goal: 'Bouger 30 minutes', advice: `${name}, à un rythme où tu peux encore parler.`, action },
        bienetre: { goal: 'Bouger en douceur', advice: `${name}. Vingt minutes suffisent, sans chercher la performance.`, action },
      }[profile];
    }
  }
}

function stateOf(kind: DayKind, f: Facts): string {
  if (kind === 'pause') return 'Tu es en pause.';
  if (kind === 'reprise') return 'Tout ce que tu as fait avant compte toujours.';
  if (!f.left) return `Semaine chargée : ${count(f.done)} sur ${f.target}.`;
  // Trop tard pour tout placer : on ne réclame pas l'impossible.
  if (!f.done && f.target > f.daysLeft) return 'Une seule séance d’ici dimanche compte déjà.';
  if (!f.done) return `${count(f.target)} à placer d’ici dimanche.`;
  return `${count(f.done)} sur ${f.target} cette semaine.`;
}

function habitsOf(d: MorningData, kind: DayKind, f: Facts, now: number): string[] {
  if (kind === 'pause') return [];
  const out: string[] = [];
  const yesterday = f.days.has(addDays(f.today, -1));
  if (yesterday) out.push('Séance faite hier, bien joué.');
  if (kind === 'seance' && f.usual >= HABIT) out.push(`Le ${WEEKDAYS[new Date(now).getDay()]} est un de tes jours : ${f.usual} fois sur les ${WATCHED} dernières semaines.`);
  if (kind === 'seance' && !yesterday && f.away !== null && f.away >= 3) out.push(`${f.away} jours depuis ta dernière séance.`);
  const past = d.workouts.filter((w) => w.startedAt <= now);
  if (kind === 'seance' && past.length >= 5 && !plannedOn(d, f.today)) out.push(`Ton créneau habituel : vers ${timeLabel(usualTime(past))}.`);
  const { streak } = computeProgress(d.workouts, d.settings, now, d);
  if (streak >= 2) out.push(`Streak de ${plural(streak, 'semaine')}.`);
  return out;
}

function bodyOf(d: MorningData, today: string): string | null {
  const check = d.checks.find((c) => c.date === today);
  if (check) {
    const plan = planFor(check);
    return `${plan.title}. ${plan.text}`;
  }
  const slept = d.health.find((h) => h.date === today)?.sleepMin;
  if (!slept) return null;
  const night = `${Math.floor(slept / 60)} h ${String(slept % 60).padStart(2, '0')} de sommeil cette nuit.`;
  return slept < 360 ? `${night} Nuit courte : allège sans culpabiliser.` : night;
}

/** Bilan du matin pour le jour de `now`. */
export function morningFor(d: MorningData, now: number): Morning {
  const f = facts(d, now);
  const planned = plannedOn(d, f.today);
  const { kind, mode } = kindOf(d, f, planned);
  const time = kind === 'seance' || kind === 'reprise' ? (planned?.time ?? null) : null;
  const profile = profileOf(d.settings.objective);
  return {
    kind, profile, time, ...goalOf(d, kind, mode, profile, now, planned), state: stateOf(kind, f), habits: habitsOf(d, kind, f, now), body: bodyOf(d, f.today),
  };
}
