import { TERMS_VERSION } from '@/data/terms';
import { acceptTerms, getState, termsSent, type State } from '@/store/store';

import { getAuth } from './auth';
import { supabase } from './supabase';

/** Conditions en vigueur acceptées par ce compte. */
export const hasAccepted = (s: Pick<State, 'terms'>, me: string) => s.terms?.version === TERMS_VERSION && s.terms.account === me;

let running: Promise<void> | null = null;
/** Note en ligne l'accord donné sur ce téléphone, ou retrouve celui donné sur un autre. À appeler après `syncWorkouts`. */
export function syncTerms(): Promise<void> {
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

async function run() {
  const me = getAuth().session?.user.id;
  if (!supabase || !me || !getState().ready || getState().account !== me) return;
  if (hasAccepted(getState(), me)) {
    if (getState().terms!.sent) return;
    const { error } = await supabase.from('terms_acceptances').upsert({ version: TERMS_VERSION }, { ignoreDuplicates: true });
    if (error) throw error;
    if (hasAccepted(getState(), me)) termsSent();
    return;
  }
  const { data, error } = await supabase.from('terms_acceptances').select('version').eq('user_id', me).eq('version', TERMS_VERSION).maybeSingle();
  if (error) throw error;
  if (data && getState().account === me && !hasAccepted(getState(), me)) acceptTerms(TERMS_VERSION, me, true);
}
