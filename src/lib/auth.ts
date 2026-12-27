import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { tr } from '@/i18n';

import { db, supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

/**
 * Instagram n'est pas dans la liste : Meta a fermé en décembre 2024 l'API qui permettait aux
 * comptes personnels de se connecter à une application tierce.
 */
export type Provider = 'google' | 'facebook' | 'x' | 'linkedin_oidc' | 'apple';

export type AuthState = { ready: boolean; session: Session | null };
let auth: AuthState = { ready: !supabase, session: null };
const listeners = new Set<() => void>();

supabase?.auth.onAuthStateChange((_event, session) => {
  auth = { ready: true, session };
  listeners.forEach((l) => l());
});

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const getAuth = () => auth;
export const onAuth = subscribe;
export const useAuth = () => useSyncExternalStore(subscribe, getAuth, getAuth);

/** Renvoie `false` si la personne a fermé la fenêtre de connexion. */
export async function signInWith(provider: Provider): Promise<boolean> {
  if (provider === 'apple' && Platform.OS === 'ios') return signInWithApple();
  // Sans barre au début : « /auth/callback » donnerait amigains:///auth/callback, que Supabase refuse.
  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await db().auth.signInWithOAuth({
    provider: provider as Exclude<Provider, 'x'>,
    options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
  });
  if (error) throw error;
  if (Platform.OS === 'web') return true;
  const result = await WebBrowser.openAuthSessionAsync(data.url!, redirectTo);
  if (result.type !== 'success') return false;
  const params = Linking.parse(result.url).queryParams ?? {};
  if (typeof params.code !== 'string') {
    if (params.error === 'access_denied') return false;
    throw new Error(String(params.error_description ?? tr('Connexion refusée')));
  }
  const { error: exchange } = await db().auth.exchangeCodeForSession(params.code);
  if (exchange) throw exchange;
  return true;
}

async function signInWithApple(): Promise<boolean> {
  try {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    });
    if (!credential.identityToken) throw new Error(tr('Apple n’a pas renvoyé de jeton'));
    const { error } = await db().auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
    if (error) throw error;
    return true;
  } catch (e) {
    if ((e as { code?: string }).code === 'ERR_REQUEST_CANCELED') return false;
    throw e;
  }
}

export async function sendEmailCode(email: string) {
  const { error } = await db().auth.signInWithOtp({ email });
  if (error) throw error;
}

export async function verifyEmailCode(email: string, token: string) {
  const { error } = await db().auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

export const signOut = () => db().auth.signOut({ scope: 'local' });

export async function deleteAccount() {
  const { error } = await db().rpc('delete_account');
  if (error) throw error;
  await signOut();
}
