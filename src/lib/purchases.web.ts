import { DEMO, demoOffers, demoPurchase, startDemo } from './demo';
import type { Offer } from './premium';
import type { PurchaseResult } from './purchases';

/** L'aperçu dans le navigateur ne vend rien : tout y reste ouvert, sauf avec le faux magasin d'essai. */
export function startPurchases() {
  if (DEMO) void startDemo();
}
export const fetchOffers = async (): Promise<Offer[]> => (DEMO ? demoOffers() : []);
export const purchase = async (offer: Offer): Promise<PurchaseResult> => (DEMO ? demoPurchase(offer) : 'cancelled');
export const restore = async () => false;
