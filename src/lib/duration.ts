import type { ActiveWorkout } from './types';

const MIN = 60000;
/** Au-delà d'une demi-heure sans série validée, on suppose que la séance était en pause ou déjà finie. */
const LONG_GAP = 30 * MIN;
/** Ce qu'on laisse à la place d'un long trou : ranger, s'étirer. */
const SHORT_GAP = 5 * MIN;
/** Séance sans heure de validation connue. */
const TOO_LONG = 180 * MIN;

/** Durée la plus courte possible et durée probable des séries validées, en millisecondes. */
function expected(a: ActiveWorkout) {
  let least = 0;
  let likely = 0;
  for (const e of a.exercises)
    for (const s of e.sets) {
      if (!s.done) continue;
      const sec = e.mode === 'time' ? (s.seconds ?? 0) : null;
      least += (sec ?? 15) * 1000;
      likely += ((sec ?? 40) + e.restSec) * 1000;
    }
  return { least, likely };
}

/**
 * Durée proposée, en minutes, quand celle de la séance semble fausse. `null` si elle est plausible.
 * Trois cas : un long moment sans série validée, bien trop peu de temps pour les séries, ou des heures sans repère.
 */
export function doubtfulDuration(a: ActiveWorkout, now: number): { minutes: number; suggested: number } | null {
  const total = now - a.startedAt;
  const { least, likely } = expected(a);
  const answer = (ms: number) => ({ minutes: toMinutes(total), suggested: toMinutes(ms) });

  if (total < least && likely >= 5 * MIN) return answer(likely);

  const marks = [...(a.marks ?? [])].sort((x, y) => x.at - y.at);
  if (!marks.length) return total > TOO_LONG ? answer(Math.min(total, likely)) : null;

  let idle = 0;
  let from = a.startedAt;
  for (const m of [...marks, { at: now, sec: 0 }]) {
    const gap = m.at - from - m.sec * 1000;
    // Plusieurs séries cochées d'un coup : la personne s'entraînait et a tout noté après.
    const caughtUp = marks.filter((x) => x.at >= m.at && x.at < m.at + 2 * MIN).length >= 4;
    if (gap > LONG_GAP && !caughtUp) idle += gap - SHORT_GAP;
    from = m.at;
  }
  return idle ? answer(total - idle) : null;
}

export const toMinutes = (ms: number) => Math.max(1, Math.round(ms / MIN));
