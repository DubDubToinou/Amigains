export type Span = { from: number; to: number };

const HOUR = 3_600_000;

/**
 * Minutes dormies pour la nuit qui finit le jour donné (de 18 h la veille à 18 h).
 * Une montre et un téléphone notent souvent la même nuit : les périodes qui se chevauchent comptent une fois.
 */
export function sleepMinutes(spans: Span[], midnight: number): number | null {
  const [start, end] = [midnight - 6 * HOUR, midnight + 18 * HOUR];
  const list = spans
    .map((s) => ({ from: Math.max(s.from, start), to: Math.min(s.to, end) }))
    .filter((s) => s.to > s.from)
    .sort((a, b) => a.from - b.from);
  let [total, until] = [0, 0];
  for (const s of list) {
    if (s.to <= until) continue;
    total += s.to - Math.max(s.from, until);
    until = s.to;
  }
  return total ? Math.round(total / 60000) : null;
}
