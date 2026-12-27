import { tr } from '@/i18n';

import { INVITE_COINS } from './economy';
import { addDays, dayKey, daysBetween, dayTime, plural } from './format';
import { computeProgress } from './game';
import { morningFor, type MorningData } from './morning';
import { isPaused } from './pause';
import { plannedOn, timeAt, timeLabel } from './schedule';
import type { Evening } from './types';
import { weekStart } from './workout';

export type Planned = { id: string; at: number; title: string; body: string; /** Écran ouvert au toucher. */ url?: string };

/**
 * iOS garde 64 notifications au plus, compléments compris (40). Sans ouvrir l'app, les messages
 * s'arrêtent d'eux-mêmes au bout de quelques jours : mieux vaut se taire que lasser.
 */
const [MORNINGS, EVENINGS] = [7, 5];

const at = (day: string, hour: number, minute = 0) => new Date(dayTime(day)).setHours(hour, minute, 0, 0);
const nextDays = (now: number, n: number) => Array.from({ length: n }, (_, i) => addDays(dayKey(now), i));

/**
 * Bilans des matins à venir, chacun calculé pour son jour comme si aucune séance n'était ajoutée d'ici là.
 * `locked` : sans Premium, le message arrive toujours mais n'annonce ni n'ouvre un écran réservé.
 * Une séance terminée les reprogramme. Le texte s'affiche écran verrouillé : jamais de donnée de santé.
 */
export function morningReminders(d: MorningData, now: number, locked = false): Planned[] {
  const { morning } = d.settings;
  if (!morning) return [];
  return nextDays(now, MORNINGS).flatMap((day) => {
    const time = at(day, morning.hour, morning.minute);
    if (time <= now) return [];
    const m = morningFor(d, time);
    if (m.kind === 'pause' || m.kind === 'fait') return [];
    return [{
      id: `matin:${day}`, at: time, url: locked ? '/' : '/morning',
      title: m.time ? tr('Aujourd’hui : {0} à {1}', m.goal, timeLabel(m.time)) : tr('Objectif du jour : {0}', m.goal),
      // La question d'abord : c'est elle qui invite à ouvrir le bilan.
      body: [...(locked || d.checks.some((c) => c.date === day) ? [] : [tr('Quelle est ta météo du jour ?')]), m.state, ...m.habits.slice(0, 1), m.time && !locked ? tr('Touche pour changer l’heure.') : m.advice].join(' '),
    }];
  });
}

const HOUR = 3_600_000;

/** Une heure avant chaque séance prévue. Sans jours choisis, deux jours après la dernière séance, à 18 h. */
export function trainingReminders(d: MorningData, now: number, locked = false): Planned[] {
  if (!d.settings.reminders) return [];
  const planned = nextDays(now, MORNINGS).flatMap((day): Planned[] => {
    const p = plannedOn(d, day);
    if (!p || timeAt(day, p.time) - HOUR <= now) return [];
    const m = morningFor(d, timeAt(day, p.time));
    // Séance déjà faite, pause, ou forme trop basse sans décision de la personne : pas de rappel.
    if (!m.time) return [];
    return [{ id: `rappel:${day}`, at: timeAt(day, p.time) - HOUR, url: locked ? '/' : '/morning', title: tr('{0} dans une heure', m.goal), body: tr('C’est prévu à {0}. Prépare ton sac et ta gourde.', timeLabel(p.time)) }];
  });
  if (planned.length || d.schedule.length) return planned;
  const day = addDays(dayKey(d.workouts[0]?.startedAt ?? now), 2);
  const time = at(day, 18);
  if (time <= now || isPaused(d.pauses, dayKey(now)) || isPaused(d.pauses, day)) return [];
  return [{ id: 'rappel', at: time, url: '/', title: tr('Ta séance t’attend'), body: tr('Une séance de plus et ta barre de la semaine se charge.') }];
}

export function eveningReminders(d: MorningData, evenings: Evening[], now: number): Planned[] {
  if (!d.settings.eveningReminder) return [];
  return nextDays(now, EVENINGS)
    .filter((day) => at(day, 21, 30) > now && !evenings.some((e) => e.date === day))
    .map((day) => ({
      id: `soiree:${day}`, at: at(day, 21, 30), url: '/evening', title: tr('Ta soirée'), body: tr('Sept minutes pour souffler avant de dormir.'),
    }));
}

/** Dimanche à 19 h. */
export function weeklyReminder(d: MorningData, now: number): Planned[] {
  if (!d.settings.weeklyReview) return [];
  const sunday = addDays(dayKey(weekStart(now)), 6);
  const day = at(sunday, 19) > now ? sunday : addDays(sunday, 7);
  if (isPaused(d.pauses, day)) return [];
  const { week, streak } = computeProgress(d.workouts, d.settings, at(day, 19), d);
  const body = !week.done ? tr('Une semaine calme. Demain, on repart à zéro.')
    : week.done >= week.target ? tr('Objectif atteint : {0}. Streak de {1}.', plural(week.done, 'séance'), plural(streak, 'semaine'))
      : tr('{0} sur {1}. Chacune compte, la prochaine semaine commence demain.', plural(week.done, 'séance'), week.target);
  return [{ id: `semaine:${day}`, at: at(day, 19), url: '/stats', title: tr('Ta semaine'), body }];
}

/** Premier samedi du mois qui contient `day`. */
function firstSaturday(day: string): string {
  const first = `${day.slice(0, 7)}-01`;
  return addDays(first, (6 - new Date(dayTime(first)).getDay() + 7) % 7);
}

/**
 * Une idée par mois : le premier samedi à 11 h. Rien si la personne a déjà invité dans les 30 jours,
 * est en pause, ou ne s'est pas entraînée depuis deux semaines.
 */
export function inviteReminder(d: MorningData, invitedAt: number | null, now: number): Planned[] {
  if (!d.settings.inviteReminder) return [];
  const saturday = firstSaturday(dayKey(now));
  const day = at(saturday, 11) > now ? saturday : firstSaturday(addDays(`${saturday.slice(0, 7)}-28`, 5));
  const last = d.workouts[0]?.startedAt;
  if (!last || daysBetween(dayKey(last), day) > 14 || isPaused(d.pauses, day)) return [];
  if (invitedAt && daysBetween(dayKey(invitedAt), day) < 30) return [];
  return [{
    id: `amis:${day}`, at: at(day, 11), url: '/invite', title: tr('Et si tu t’entraînais avec un ami ?'),
    body: tr('Invite-le : {0} jetons pour toi, {1} pour ton ami, dès sa première séance.', INVITE_COINS.host, INVITE_COINS.guest),
  }];
}
