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

/** Longueur minimale d'un mot de passe. À reporter dans Supabase, qui la vérifie aussi. */
export const MIN_PASSWORD = 8;

const codeOf = (e: unknown) => (e as { code?: string } | null)?.code;

/** `code` : un e-mail de confirmation est parti. `done` : le compte est ouvert. `exists` : l'adresse a déjà un compte. */
export async function signUpByEmail(email: string, password: string): Promise<'code' | 'done' | 'exists'> {
  const { data, error } = await db().auth.signUp({ email, password });
  if (codeOf(error) === 'user_already_exists') return 'exists';
  if (error) throw error;
  if (data.session) return 'done';
  // Pour une adresse déjà confirmée, Supabase n'envoie rien et renvoie un compte factice, sans identité.
  return data.user?.identities?.length === 0 ? 'exists' : 'code';
}

/** `code` : le mot de passe est bon mais l'adresse n'est pas confirmée ; un nouveau code est parti. */
export async function signInByEmail(email: string, password: string): Promise<'code' | 'done'> {
  const { error } = await db().auth.signInWithPassword({ email, password });
  if (codeOf(error) === 'email_not_confirmed') {
    // Un code envoyé il y a moins d'une minute reste valable.
    await resendSignUpCode(email).catch((e) => {
      if (codeOf(e) !== 'over_email_send_rate_limit') throw e;
    });
    return 'code';
  }
  if (error) throw error;
  return 'done';
}

export async function resendSignUpCode(email: string) {
  const { error } = await db().auth.resend({ type: 'signup', email });
  if (error) throw error;
}

/** Supabase ne dit pas si l'adresse a un compte. */
export async function sendResetCode(email: string) {
  const { error } = await db().auth.resetPasswordForEmail(email);
  if (error) throw error;
}

/** Ouvre la session. Le code ne sert qu'une fois : le mot de passe s'enregistre ensuite avec `savePassword`. */
export async function verifyEmailCode(email: string, token: string, why: 'signup' | 'reset') {
  const { error } = await db().auth.verifyOtp({ email, token, type: why === 'reset' ? 'recovery' : 'email' });
  if (error) throw error;
}

/**
 * Sert aussi après une inscription : si l'adresse attendait déjà sa confirmation, Supabase a gardé le premier
 * mot de passe, peut-être choisi par quelqu'un d'autre.
 */
export async function savePassword(password: string) {
  const { error } = await db().auth.updateUser({ password });
  if (error && codeOf(error) !== 'same_password') throw error;
}

/** Message pour une erreur propre à la connexion, sinon `null`. */
export function authErrorText(e: unknown): string | null {
  switch (codeOf(e)) {
    case 'invalid_credentials': return tr('Adresse ou mot de passe incorrect. Si tu as créé ton compte avec un réseau, utilise son bouton ou choisis « Mot de passe oublié ».');
    case 'weak_password': return tr('Ce mot de passe est trop facile à deviner. Choisis-en un plus long ou moins courant.');
    case 'otp_expired': return tr('Ce code est incorrect ou a expiré. Demandes-en un nouveau.');
    case 'email_address_invalid':
    case 'validation_failed': return tr('Cette adresse e-mail n’est pas acceptée. Vérifie-la.');
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return tr('Trop de demandes. Attends quelques minutes puis réessaie.');
    case 'email_address_not_authorized':
    case 'email_provider_disabled': return tr('La connexion par e-mail n’est pas disponible pour le moment.');
    default: return null;
  }
}

export const signOut = () => db().auth.signOut({ scope: 'local' });

export async function deleteAccount() {
  const { error } = await db().rpc('delete_account');
  if (error) throw error;
  await signOut();
}
