import { addDays, dayKey } from './format';
import type { Pause } from './types';

export const isPaused = (pauses: Pause[], day: string) =>
  pauses.some((p) => p.from <= day && (p.to === null || day <= p.to));

/** Repousse une échéance d'autant de jours que la pause en a pris, jours à venir non compris. */
export function shiftDeadline(deadline: string, since: string, pauses: Pause[], today: string): string {
  let end = deadline;
  for (let day = since; day <= end && day <= today; day = addDays(day, 1))
    if (isPaused(pauses, day)) end = addDays(end, 1);
  return end;
}

/** Vrai si la semaine commençant à `start` touche une pause. */
export function weekPaused(pauses: Pause[], start: number, today: string): boolean {
  if (!pauses.length) return false;
  const from = dayKey(start);
  const last = addDays(from, 6);
  return pauses.some((p) => p.from <= last && from <= (p.to ?? today));
}
