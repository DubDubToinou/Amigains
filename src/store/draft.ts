import { useSyncExternalStore } from 'react';

import { OBJECTIVES } from '@/data/programs';
import type { Routine } from '@/lib/types';

import { getState } from './store';

/** Programme en cours d'édition, partagé entre l'éditeur et le choix d'exercices. */
let draft: Routine | null = null;
const listeners = new Set<() => void>();

export function setDraft(next: Routine | null) {
  draft = next;
  listeners.forEach((l) => l());
}

export function addToDraft(ids: string[]) {
  if (!draft) return;
  const { sets, reps, restSec } = OBJECTIVES[getState().settings.objective];
  setDraft({
    ...draft,
    exercises: [...draft.exercises, ...ids.map((exerciseId) => ({ exerciseId, sets, reps, restSec }))],
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useDraft = () => useSyncExternalStore(subscribe, () => draft, () => draft);
