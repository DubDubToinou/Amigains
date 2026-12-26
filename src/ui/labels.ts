import { clock, kg, plural } from '@/lib/format';
import type { Best } from '@/lib/workout';

export const bestLabel = (b: Best) =>
  b.kg ? kg(b.kg) : b.seconds ? clock(b.seconds) : plural(b.reps, 'répétition');
