import { getState, markBackup, restoreBackup, subscribe, type State } from '@/store/store';

import { getAuth } from './auth';
import { backupHash, readBackup, snapshot } from './backup';
import { supabase } from './supabase';
import { hasAccepted } from './terms';

let running: Promise<void> | null = null;
/** Échange la sauvegarde avec le compte. Un seul échange à la fois. À appeler après `syncWorkouts`, qui rattache le compte. */
export function syncBackup(): Promise<void> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

async function run() {
  const me = getAuth().session?.user.id;
  // Un compte plus ancien que les conditions apprend d'abord que cette sauvegarde existe, en les acceptant.
  if (!supabase || !me || !getState().ready || getState().account !== me || !hasAccepted(getState(), me)) return;
  // Un autre téléphone a pu écrire entre la lecture et l'envoi : on relit, puis on recommence.
  for (let i = 0; i < 4; i++) {
    const { data: row, error } = await supabase.from('backups').select('version, data').eq('user_id', me).maybeSingle();
    if (error) throw error;
    const before = getState();
    if (before.account !== me) return;
    const online = row && readBackup(row.data);
    if (online && row.version !== before.backup?.version) restoreBackup(online, backupHash(snapshot(before)) !== before.backup?.hash);
    const data = snapshot(getState());
    const hash = backupHash(data);
    if (online && hash === backupHash(online)) return markBackup(row.version, hash, data);

    const version = (row?.version ?? 0) + 1;
    const next = { version, data, updated_at: new Date().toISOString() };
    const sent = row
      ? await supabase.from('backups').update(next).eq('user_id', me).eq('version', row.version).select('version')
      : await supabase.from('backups').upsert({ user_id: me, ...next }, { ignoreDuplicates: true }).select('version');
    if (sent.error) throw sent.error;
    if (getState().account !== me) return;
    // Un changement fait pendant l'envoi garde un autre résumé : il repart au prochain échange.
    if (sent.data.length) return markBackup(version, hash, data);
  }
}

const WATCHED = [
  'purchases', 'bonuses', 'bets', 'plans', 'steps', 'pauses', 'routines', 'goals', 'favorites', 'schedule', 'seasons', 'settings', 'rests',
  'checks', 'evenings',
] as const satisfies (keyof State)[];
/** Quelques gestes d'affilée partent en un seul envoi. */
const WAIT = 3000;

/** Envoie les changements peu après qu'ils ont été faits. Renvoie la fonction d'arrêt. */
export function watchBackup(): () => void {
  let last = getState();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = subscribe(() => {
    const now = getState();
    const changed = WATCHED.some((k) => now[k] !== last[k]);
    last = now;
    // Avant le premier échange, c'est `sync` qui commence, une fois le compte rattaché.
    if (!changed || !now.backup || now.account !== getAuth().session?.user.id) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (backupHash(snapshot(getState())) !== getState().backup?.hash) void syncBackup().catch(() => {}); // Hors ligne : à la prochaine ouverture.
    }, WAIT);
  });
  return () => {
    stop();
    clearTimeout(timer);
  };
}
