import { getLanguage, localized } from '@/i18n';

import { dayStart } from './format';
import type { DaySlot, SessionPick, TimeOfDay, TrainingDay, Workout } from './types';

export type Habits = { schedule: TrainingDay[]; slots: DaySlot[] };
export type PlannedSession = { time: TimeOfDay; pick: SessionPick; /** Heure choisie pour ce jour précis. */ chosen: boolean };

export const AUTO: SessionPick = { type: 'auto' };
export const WEEK = localized(['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']);
export const weekdayOf = (date: string) => (new Date(dayStart(date)).getDay() + 6) % 7;

/** Séance prévue ce jour-là. Le choix fait pour la date l'emporte sur l'habitude. */
export function plannedOn({ schedule, slots }: Habits, date: string): PlannedSession | null {
  const habit = schedule.find((h) => h.weekday === weekdayOf(date));
  const slot = slots.find((s) => s.date === date);
  if (slot) return slot.time && { time: slot.time, pick: habit?.pick ?? AUTO, chosen: true };
  return habit ? { time: habit.time, pick: habit.pick, chosen: false } : null;
}

/** Repos voulu : séance retirée pour ce jour, ou jour hors des habitudes. */
export const isDayOff = (h: Habits, date: string) =>
  !plannedOn(h, date) && (h.schedule.length > 0 || h.slots.some((s) => s.date === date));

export const timeAt = (date: string, t: TimeOfDay) => new Date(dayStart(date)).setHours(t.hour, t.minute, 0, 0);
/** « 18 h 30 » en français, « 18:30 » ailleurs. */
export function timeLabel(t: TimeOfDay): string {
  const minute = String(t.minute).padStart(2, '0');
  if (getLanguage() !== 'fr') return `${t.hour}:${minute}`;
  return `${t.hour}\u00a0h${t.minute ? `\u00a0${minute}` : ''}`;
}

/** Avance ou recule l'heure, entre 5 h et 23 h : le rappel tombe toujours le même jour. */
export function shiftTime(t: TimeOfDay, minutes: number): TimeOfDay {
  const total = Math.min(23 * 60, Math.max(5 * 60, t.hour * 60 + t.minute + minutes));
  return { hour: Math.floor(total / 60), minute: total % 60 };
}

/** Heure habituelle d'après les dernières séances, 18 h sans assez de recul. */
export function usualTime(workouts: Workout[]): TimeOfDay {
  const hours = workouts.slice(0, 10).map((w) => new Date(w.startedAt).getHours()).sort((a, b) => a - b);
  return shiftTime({ hour: hours.length >= 5 ? hours[Math.floor(hours.length / 2)] : 18, minute: 0 }, 0);
}
