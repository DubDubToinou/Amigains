import { useCallback, useEffect, useSyncExternalStore } from 'react';

import type { Look } from '@/data/avatar';
import { getState, markLookSynced, restoreLook, subscribe as onStore } from '@/store/store';

import { getAuth, onAuth } from './auth';
import { readLook } from './avatar';
import { supabase } from './supabase';

/**
 * Avatars des autres. Une liste en demande beaucoup à la fois : ils sont lus en un seul appel, puis gardés quelques minutes.
 * Le serveur ne renvoie que ceux que la personne connectée a le droit de voir.
 */
const FRESH = 5 * 60000;
let cache = new Map<string, { look: Look | null; at: number }>();
let waiting = new Set<string>();
let owner: string | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const myId = () => getAuth().session?.user.id;

// Un autre compte n'a pas les mêmes amis : rien n'est gardé de l'un à l'autre.
onAuth(() => {
  if (myId() === owner) return;
  owner = myId();
  cache = new Map();
  emit();
});

async function load() {
  const ids = [...waiting];
  waiting = new Set();
  const who = myId();
  if (!supabase || !who) return;
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const { data, error } = await supabase.from('avatars').select('user_id, look').in('user_id', part);
    if (error || who !== myId()) return; // L'initiale reste affichée, la prochaine liste réessaiera.
    const found = new Map(data.map((r) => [r.user_id as string, readLook(r.look)]));
    for (const id of part) cache.set(id, { look: found.get(id) ?? null, at: Date.now() });
  }
  emit();
}

function request(id: string, force = false) {
  const known = cache.get(id);
  if (!supabase || id === myId() || waiting.has(id) || (!force && known && Date.now() - known.at < FRESH)) return;
  if (!waiting.size) setTimeout(() => void load().catch(() => {}), 30);
  waiting.add(id);
}
export const refreshLook = (id: string) => request(id, true);

const subscribe = (l: () => void) => {
  listeners.add(l);
  const off = onStore(l);
  return () => {
    listeners.delete(l);
    off();
  };
};

/** Avatar d'une personne, `null` si elle n'en a pas ou ne le montre pas. Le mien vient du téléphone. */
export function useLook(id: string): Look | null {
  useEffect(() => request(id), [id]);
  const read = useCallback(() => (id === myId() ? getState().look : (cache.get(id)?.look ?? null)), [id]);
  return useSyncExternalStore(subscribe, read, read);
}

/** Envoie mon avatar s'il a changé, sinon reprend celui du compte. */
export async function syncLook() {
  const me = myId();
  const { look, lookPublic, lookSynced, account, ready } = getState();
  if (!supabase || !me || !ready || account !== me) return;
  if (look && !lookSynced) {
    const { error } = await supabase.from('avatars').upsert({ user_id: me, look, is_public: lookPublic, updated_at: new Date().toISOString() });
    if (error) throw error;
    markLookSynced(look, lookPublic);
    return;
  }
  const { data, error } = await supabase.from('avatars').select('look, is_public').eq('user_id', me).maybeSingle();
  if (error) throw error;
  const online = readLook(data?.look);
  const now = getState();
  // La personne a pu changer d'avatar ou de compte pendant la lecture.
  if (!data || !online || now.look !== look || now.lookSynced !== lookSynced || now.account !== me) return;
  if (JSON.stringify(online) !== JSON.stringify(look) || data.is_public !== lookPublic) restoreLook(online, data.is_public as boolean);
}
