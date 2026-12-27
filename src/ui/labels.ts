import { exerciseName } from '@/data/catalog';
import { tr } from '@/i18n';
import { clock, kg, plural, volumeLabel } from '@/lib/format';
import type { Goal } from '@/lib/types';
import type { Best } from '@/lib/workout';

export const bestLabel = (b: Best) =>
  b.kg ? kg(b.kg) : b.seconds ? clock(b.seconds) : plural(b.reps, 'répétition');

export function goalText(g: Goal) {
  switch (g.type) {
    case 'lift': return { title: tr('{0} à {1}', exerciseName(g.exerciseId), kg(g.target)), value: kg };
    case 'bodyweight': return { title: tr('Peser {0}', kg(g.target)), value: kg };
    case 'sessions': return { title: tr('Faire {0}', plural(g.target, 'séance')), value: (n: number) => plural(n, 'séance') };
    case 'volume': return { title: tr('Soulever {0}', volumeLabel(g.target)), value: volumeLabel };
  }
}

/** Phrase proposée à la cordée. Le poids visé n'y figure jamais d'office. */
export const ropeLabel = (g: Goal) => (g.type === 'bodyweight' ? tr('Mon objectif de poids') : goalText(g).title);
