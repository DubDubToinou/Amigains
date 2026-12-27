import { attachAccount, clearDeleted, getState, markSynced, mergeRemote } from '@/store/store';

import { getAuth } from './auth';
import { dayKey } from './format';
import { computeProgress } from './game';
import { dropPhoto } from './photo-files';
import { supabase } from './supabase';
import type { Workout } from './types';
import { workoutVolume } from './workout';

let running: Promise<void> | null = null;
const PAGE = 200;

/**
 * Envoie les séances locales sur le compte et récupère celles faites sur un autre téléphone.
 * Une séance terminée ne change plus : il suffit de comparer les identifiants.
 * En cas d'échec réseau rien n'est perdu, l'envoi reprend à la synchronisation suivante.
 */
export function syncWorkouts(): Promise<void> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

async function run() {
  const user = getAuth().session?.user.id;
  if (!supabase || !user || !getState().ready) return;
  const old = getState().portrait?.file;
  attachAccount(user);
  if (old && !getState().portrait) dropPhoto(old); // Un autre compte s'est connecté : la photo du précédent s'efface.

  const { deleted } = getState();
  if (deleted.length) {
    const { error } = await supabase.from('workouts').delete().in('id', deleted);
    if (error) throw error;
    clearDeleted(deleted);
  }

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('workouts')
      .select('data')
      .order('id')
      .range(from, from + PAGE - 1);
    if (error) throw error;
    mergeRemote(data.map((r) => r.data as Workout));
    if (data.length < PAGE) break;
  }

  const { workouts, synced, settings } = getState();
  const pending = workouts.filter((w) => !synced.includes(w.id));
  if (!pending.length) return;
  const { gains } = computeProgress(workouts, settings, Date.now());
  for (let i = 0; i < pending.length; i += 50) {
    const part = pending.slice(i, i + 50);
    const { error } = await supabase.from('workouts').upsert(
      part.map((w) => ({
        id: w.id,
        local_date: dayKey(w.startedAt),
        duration_sec: Math.max(0, Math.round((w.endedAt - w.startedAt) / 1000)),
        volume_kg: workoutVolume(w),
        xp: gains.get(w.id)?.xp ?? 0,
        data: w,
      })),
    );
    if (error) throw error;
    markSynced(part.map((w) => w.id));
  }
}
