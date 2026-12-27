import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** `null` tant que le projet Supabase n'est pas configuré : l'application marche alors sans compte. */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: Platform.OS === 'web',
          flowType: 'pkce',
        },
      })
    : null;

/** Réseaux activés dans Supabase. `null` si la réponse n'arrive pas. */
export async function enabledNetworks(): Promise<Record<string, boolean> | null> {
  if (!url || !key) return null;
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
    const external = r.ok ? ((await r.json()) as { external?: Record<string, boolean> }).external : null;
    // Supabase n'annonce pas X : « twitter » est l'ancienne connexion, que l'app n'utilise pas.
    return external ? { ...external, x: process.env.EXPO_PUBLIC_X_SIGN_IN === '1' } : null;
  } catch {
    return null;
  }
}

export function db(): SupabaseClient {
  if (!supabase) throw new Error('Supabase non configuré');
  return supabase;
}

if (supabase && Platform.OS !== 'web') {
  const client = supabase;
  AppState.addEventListener('change', (s) => {
    if (s === 'active') void client.auth.startAutoRefresh();
    else void client.auth.stopAutoRefresh();
  });
}
