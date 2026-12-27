import { exerciseName } from '@/data/catalog';
import { clock, kg, plural, volumeLabel } from '@/lib/format';
import type { Goal } from '@/lib/types';
import type { Best } from '@/lib/workout';

export const bestLabel = (b: Best) =>
  b.kg ? kg(b.kg) : b.seconds ? clock(b.seconds) : plural(b.reps, 'répétition');

export function goalText(g: Goal) {
  switch (g.type) {
    case 'lift': return { title: `${exerciseName(g.exerciseId)} à ${kg(g.target)}`, value: kg };
    case 'bodyweight': return { title: `Peser ${kg(g.target)}`, value: kg };
    case 'sessions': return { title: `Faire ${plural(g.target, 'séance')}`, value: (n: number) => plural(n, 'séance') };
    case 'volume': return { title: `Soulever ${volumeLabel(g.target)}`, value: volumeLabel };
  }
}

/** Phrase proposée à la cordée. Le poids visé n'y figure jamais d'office. */
export const ropeLabel = (g: Goal) => (g.type === 'bodyweight' ? 'Mon objectif de poids' : goalText(g).title);
