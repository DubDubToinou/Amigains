import { getState, saveHealth } from '@/store/store';

import { addDays, dayKey } from './format';
import { readHealth } from './health';

/** Relit les derniers jours : une montre envoie souvent ses mesures en retard. */
export async function syncHealth(days = 3) {
  if (!getState().healthLinked) return;
  const today = dayKey(Date.now());
  const list = await readHealth(Array.from({ length: days }, (_, i) => addDays(today, -i)));
  if (getState().healthLinked) saveHealth(list.filter((d) => d.steps || d.sleepMin || d.restingHr));
}
