import { localized } from '@/i18n';

import { dayKey } from './format';
import { weekStart } from './workout';

export type RankPeriod = 'week' | 'month' | 'year';

export const RANK_PERIODS: { value: RankPeriod; label: string; title: string; reset: string }[] = localized([
  { value: 'week', label: 'Semaine', title: 'XP de la semaine', reset: 'Le classement repart de zéro chaque lundi.' },
  { value: 'month', label: 'Mois', title: 'XP du mois', reset: 'Le classement repart de zéro le 1er de chaque mois.' },
  { value: 'year', label: 'Année', title: 'XP de l’année', reset: 'Le classement repart de zéro le 1er janvier.' },
], ['label', 'title', 'reset']);

/** Premier et dernier jour de la semaine, du mois ou de l'année en cours, à l'heure locale. */
export function rankRange(period: RankPeriod, now: number): { from: string; to: string } {
  const start = new Date(period === 'week' ? weekStart(now) : now);
  const y = start.getFullYear();
  const m = start.getMonth();
  const [from, to] =
    period === 'week'
      ? [start, new Date(y, m, start.getDate() + 6)]
      : period === 'month'
        ? [new Date(y, m, 1), new Date(y, m + 1, 0)]
        : [new Date(y, 0, 1), new Date(y, 11, 31)];
  return { from: dayKey(from), to: dayKey(to) };
}
