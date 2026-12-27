import * as StoreReview from 'expo-store-review';
import { Linking, Platform } from 'react-native';

import type { State } from '@/store/store';

/** Une absence plus courte n'est pas une nouvelle ouverture : la personne répondait juste à un message. */
export const AWAY_MS = 30 * 60_000;
/** Google Play n'affiche rien si on redemande avant un mois environ. Apple s'arrête à trois demandes par an. */
const AGAIN_MS = 30 * 86_400_000;

/**
 * Vrai à partir de la deuxième ouverture, puis une fois par mois.
 * Ni Apple ni Google ne disent si une note a été donnée : seul le réglage arrête les demandes.
 */
export const reviewDue = (s: Pick<State, 'settings' | 'opens' | 'reviewAskedAt'>, now: number) =>
  s.settings.onboarded && s.settings.reviewPrompt && s.opens >= 2 && (!s.reviewAskedAt || now - s.reviewAskedAt >= AGAIN_MS);

/** Le magasin peut afficher sa fenêtre de notation (jamais dans le navigateur ni sur TestFlight). */
export const canAskReview = () => StoreReview.isAvailableAsync();
/** Fenêtre d'Apple ou de Google, sans texte à nous avant : les deux magasins interdisent les demandes maison. */
export const askReview = () => StoreReview.requestReview();

/** Page de notation du magasin, `null` tant que son adresse n'est pas dans `app.json`. */
export function reviewUrl(): string | null {
  const url = StoreReview.storeUrl();
  return url && Platform.OS === 'ios' ? `${url}${url.includes('?') ? '&' : '?'}action=write-review` : url;
}
export const openReviewPage = (url: string) => Linking.openURL(url);
