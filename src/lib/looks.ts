import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';

import type { Look } from '@/data/avatar';
import { getState, keepFace, markFaceSent, portraitSent, restoreFace, sameFace, shownKind, useStore, type OnlineFace } from '@/store/store';

import { getAuth, onAuth, useAuth } from './auth';
import { readLook } from './avatar';
import { newId } from './id';
import { photoUri } from './photo-files';
import { supabase } from './supabase';

/** Ce qui représente une personne. `key` évite de retélécharger une photo dont l'adresse temporaire change. */
export type Face = { kind: 'avatar'; look: Look } | { kind: 'photo'; uri: string; key: string };

/**
 * Avatars et photos des autres. Une liste en demande beaucoup à la fois : ils sont lus en un seul appel, puis gardés quelques
 * minutes. Le serveur ne renvoie que ceux que la personne connectée a le droit de voir.
 */
const FRESH = 5 * 60000;
let cache = new Map<string, { face: Face | null; at: number }>();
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

type Row = { user_id: string; kind: string; look: unknown; photo: string | null };

async function load() {
  const ids = [...waiting];
  waiting = new Set();
  const who = myId();
  if (!supabase || !who) return;
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const { data, error } = await supabase.from('avatars').select('user_id, kind, look, photo').in('user_id', part);
    if (error) return; // L'initiale reste affichée, la prochaine liste réessaiera.
    const rows = data as Row[];
    const paths = rows.flatMap((r) => (r.kind === 'photo' && r.photo ? [r.photo] : []));
    const urls = new Map<string | null, string>();
    if (paths.length) {
      const signed = await supabase.storage.from('portraits').createSignedUrls(paths, 3600);
      for (const x of signed.data ?? []) if (x.signedUrl) urls.set(x.path, x.signedUrl);
    }
    if (who !== myId()) return;
    for (const id of part) cache.set(id, { face: null, at: Date.now() });
    for (const r of rows) {
      const uri = urls.get(r.photo);
      const look = r.kind === 'avatar' ? readLook(r.look) : null;
      const face: Face | null = look ? { kind: 'avatar', look } : r.kind === 'photo' && r.photo && uri ? { kind: 'photo', uri, key: r.photo } : null;
      cache.set(r.user_id, { face, at: Date.now() });
    }
  }
  emit();
}

function request(id: string, force = false) {
  const known = cache.get(id);
  if (!supabase || waiting.has(id) || (!force && known && Date.now() - known.at < FRESH)) return;
  if (!waiting.size) setTimeout(() => void load().catch(() => {}), 30);
  waiting.add(id);
}
export const refreshFace = (id: string) => {
  if (id !== myId()) request(id, true);
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
function useOnline(id: string | null | undefined): Face | null {
  useEffect(() => {
    if (id) request(id);
  }, [id]);
  const read = useCallback(() => (id && cache.get(id)?.face) || null, [id]);
  return useSyncExternalStore(subscribe, read, read);
}

/** Mon avatar ou ma photo, depuis le téléphone. Une photo ajoutée sur un autre appareil vient du compte. */
export function useMyFace(): Face | null {
  const look = useStore((s) => s.look);
  const avatarOn = useStore((s) => s.avatarOn);
  const portrait = useStore((s) => s.portrait);
  const me = useAuth().session?.user.id;
  const kind = shownKind({ look, avatarOn, portrait });
  const online = useOnline(kind === 'photo' && !portrait?.file ? me : null);
  return useMemo(() => {
    if (kind === 'avatar') return { kind, look: look! };
    if (kind === 'photo') return portrait!.file ? { kind, uri: photoUri(portrait!.file), key: portrait!.file.slice(-64) } : online;
    return null;
  }, [kind, look, portrait, online]);
}

/** Avatar ou photo d'une personne, `null` si elle n'a rien choisi ou ne le montre pas. */
export function useFace(id: string): Face | null {
  const me = useAuth().session?.user.id;
  const mine = useMyFace();
  const other = useOnline(id === me ? null : id);
  return id === me ? mine : other;
}

/** Avatar désactivé et pas encore de photo : rien n'est montré, l'avatar non plus. */
const onlineKind = (s: Parameters<typeof shownKind>[0]) => shownKind(s) ?? (s.avatarOn ? 'avatar' : 'photo');

let running: Promise<void> | null = null;
/** Envoie mon avatar ou ma photo s'ils ont changé, sinon reprend ceux du compte. Un seul envoi à la fois. */
export function syncFace(): Promise<void> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

async function run() {
  const me = myId();
  if (!supabase || !me || !getState().ready || getState().account !== me) return;
  // Un changement fait pendant l'envoi repart au tour suivant.
  const sendAll = async () => { for (let i = 0; i < 5 && getState().faceDirty; i++) await send(me); };
  if (!getState().faceFirst) await sendAll();
  if (getState().faceDirty && !getState().faceFirst) return;

  const before = getState();
  const { data, error } = await supabase.from('avatars').select('kind, look, photo, is_public').eq('user_id', me).maybeSingle();
  if (error) throw error;
  const now = getState();
  // La personne a pu changer d'avatar ou de compte pendant la lecture.
  if (now.account !== me || !sameFace(before, now)) return;
  if (now.faceFirst && !data?.look && !data?.photo) {
    keepFace();
    return sendAll();
  }
  if (!data || (now.faceDirty && !now.faceFirst)) return;
  const online = { ...data, look: readLook(data.look) } as OnlineFace;
  const kind = onlineKind(now);
  const same = JSON.stringify(online.look) === JSON.stringify(readLook(now.look)) && online.photo === (now.portrait?.path ?? null) &&
    online.kind === kind && online.is_public === (kind === 'photo' ? now.portraitPublic : now.lookPublic);
  if (same) return now.faceFirst ? restoreFace(online) : undefined;
  restoreFace(online);
  if (online.kind === 'photo') request(me, true);
}

async function send(me: string) {
  const file = getState().portrait?.file;
  if (file && !getState().portrait!.path) {
    const path = `${me}/${newId()}.jpg`;
    const bytes = await (await fetch(photoUri(file))).arrayBuffer();
    const { error } = await supabase!.storage.from('portraits').upload(path, bytes, { contentType: 'image/jpeg' });
    if (error) throw error;
    portraitSent(file, path);
  }
  const s = getState();
  if (s.account !== me || (s.portrait && !s.portrait.path)) return; // Nouvelle photo choisie entre-temps.
  const kind = onlineKind(s);
  const { error } = await supabase!.from('avatars').upsert({
    user_id: me, kind, look: s.look, photo: s.portrait?.path ?? null, is_public: kind === 'photo' ? s.portraitPublic : s.lookPublic,
    updated_at: new Date().toISOString(),
  });
  if (error) throw error;
  markFaceSent(s);
  // Les photos remplacées ou retirées ne restent pas en ligne.
  const { data } = await supabase!.storage.from('portraits').list(me, { limit: 100 });
  const old = (data ?? []).map((f) => `${me}/${f.name}`).filter((p) => p !== s.portrait?.path);
  if (old.length) await supabase!.storage.from('portraits').remove(old);
}
