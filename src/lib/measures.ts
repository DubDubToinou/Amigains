import { getExercise } from '@/data/catalog';
import { localized } from '@/i18n';

import { clock, kg, num, parseNum, plural } from './format';
import type { SetEntry, Workout, WorkoutExercise } from './types';

type Mode = 'reps' | 'time';
export type Setting = { label: string; short: string; unit: string };

const SLOPE: Setting = localized({ label: 'Pente (%)', short: 'pente', unit: ' %' }, ['label', 'short', 'unit']);
const RESISTANCE: Setting = localized({ label: 'Résistance', short: 'résistance', unit: '' }, ['label', 'short']);
const LEVEL: Setting = localized({ label: 'Niveau', short: 'niveau', unit: '' }, ['label', 'short']);

/** Réglage affiché sur la machine, à noter à la place d'une charge. */
const SETTINGS: Record<string, Setting> = {
  3666: SLOPE, 684: SLOPE, // Tapis incliné, course sur tapis
  2311: LEVEL, // Escalier mécanique
  798: RESISTANCE, 2138: RESISTANCE, 2139: RESISTANCE, // Vélos
  2141: RESISTANCE, 2331: RESISTANCE, 2142: RESISTANCE, // Elliptiques, ergomètre de ski
};
/** Efforts longs sans machine réglable : course à pied, petites foulées, corde à sauter. */
const FREE = ['685', '3656', '2612'];
const HELD = ['halteres', 'leste', 'kettlebell', 'barre', 'barre-ez', 'medecine-ball'];

/** Effort long, noté en minutes : une seule série suffit en général. */
export const isEndurance = (id: string) => id in SETTINGS || FREE.includes(id);

/** Ce qu'on note à côté des répétitions ou de la durée. */
export function sideMeasure(id: string, mode: Mode): 'kg' | Setting | null {
  if (SETTINGS[id]) return SETTINGS[id];
  if (mode === 'reps') return 'kg';
  const e = getExercise(id);
  if (!e || e.stretch || isEndurance(id)) return null;
  // Un exercice compté en répétitions, mesuré en temps par choix, garde sa charge.
  return e.mode === 'reps' || HELD.includes(e.equipment) ? 'kg' : null;
}

/** Une série en toutes lettres : « 30:00, pente 12 % », « 80 kg × 8 ». */
export function setText(id: string, mode: Mode, s: Pick<SetEntry, 'kg' | 'reps' | 'seconds' | 'setting'>): string {
  const side = sideMeasure(id, mode);
  const load = side === 'kg' && s.kg ? kg(s.kg) : null;
  if (mode === 'time') {
    const extra = side && side !== 'kg' && s.setting != null ? `${side.short} ${num(s.setting)}${side.unit}` : load;
    return [clock(s.seconds ?? 0), extra].filter(Boolean).join(', ');
  }
  return load ? `${load} × ${num(s.reps ?? 0)}` : plural(s.reps ?? 0, 'répétition');
}

/** Minutes saisies, avec ou sans secondes : « 30 », « 1,5 » ou « 12:30 ». */
export function parseMinutes(text: string): number | null {
  const [m, s, ...rest] = text.split(':');
  if (rest.length) return null;
  const min = parseNum(m);
  if (s === undefined) return min === null ? null : Math.round(min * 60);
  const sec = s.trim() ? parseNum(s) : 0;
  return min === null || sec === null || sec >= 60 ? null : Math.round(min * 60 + sec);
}

/** Durée d'effort long validée dans une séance, échauffement exclu. */
export const enduranceSec = (w: Pick<Workout, 'exercises'>) =>
  w.exercises.reduce((n, e) => n + (e.mode === 'time' && isEndurance(e.exerciseId) ? sumSec(e) : 0), 0);
const sumSec = (e: WorkoutExercise) =>
  e.sets.reduce((n, s) => n + (s.done && s.kind === 'work' ? (s.seconds ?? 0) : 0), 0);
