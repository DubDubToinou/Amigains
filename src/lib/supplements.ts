import { tr } from '@/i18n';

import { addDays, dayKey, dayTime } from './format';
import type { Planned } from './reminders';
import type { Intake, Supplement, Workout } from './types';

export const isTaken = (intakes: Intake[], id: string, date: string) =>
  intakes.some((i) => i.supplementId === id && i.date === date);

export const dueSupplements = (list: Supplement[], intakes: Intake[], date: string) =>
  list.filter((s) => !isTaken(intakes, s.id, date));

/** Prévient une semaine avant la fin du pot. */
export const LOW_STOCK = 7;

/** iOS garde 64 notifications au plus : on répartit les jours à venir entre les compléments. */
const SLOTS = 40;

/**
 * Rappels à programmer à partir de maintenant. Une prise cochée supprime le rappel du jour, et
 * « après la séance » suit l'heure réelle de fin de la séance du jour.
 */
export function supplementReminders(list: Supplement[], intakes: Intake[], workouts: Workout[], now: number): Planned[] {
  if (!list.length) return [];
  const today = dayKey(now);
  const days = Math.min(14, Math.floor(SLOTS / list.length));
  const last = workouts.find((w) => dayKey(w.startedAt) === today);
  return list.flatMap((s) => {
    const title = s.dose ? `${s.name}, ${s.dose}` : s.name;
    const body = s.stock !== null && s.stock <= LOW_STOCK ? tr('C’est le moment. Il te reste {0} doses.', s.stock) : tr('C’est le moment.');
    const { when } = s;
    const times = when.type === 'apres-seance'
      ? last ? [last.endedAt + 10 * 60000] : []
      : Array.from({ length: days }, (_, i) => new Date(dayTime(addDays(today, i))).setHours(when.hour, when.minute, 0, 0));
    return times
      .filter((at) => at > now && !isTaken(intakes, s.id, dayKey(at)))
      .map((at) => ({ id: `complement:${s.id}:${dayKey(at)}`, at, title, body, url: '/supplements' }));
  });
}
