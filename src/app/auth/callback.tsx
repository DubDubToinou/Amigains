import { Redirect } from 'expo-router';

/**
 * Retour de connexion. Le code est échangé dans `signInWith` (mobile) ou par le client Supabase (web) ;
 * cette route évite seulement qu'Android affiche une page introuvable.
 */
export default function AuthCallback() {
  return <Redirect href="/community" />;
}
