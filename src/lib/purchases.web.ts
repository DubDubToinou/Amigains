import type { Offer } from './premium';
import type { PurchaseResult } from './purchases';

/** L'aperçu dans le navigateur ne vend rien : tout y reste ouvert. */
export function startPurchases() {}
export const fetchOffers = async (): Promise<Offer[]> => [];
export const purchase = async (_offer: Offer): Promise<PurchaseResult> => 'cancelled';
export const restore = async () => false;
