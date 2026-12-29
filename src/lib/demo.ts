import AsyncStorage from '@react-native-async-storage/async-storage';

import { plural } from './format';
import { setMembership, type Offer } from './premium';

/**
 * Faux magasin pour essayer Premium avant l'ouverture de la vente : aucun paiement, aucun compte de magasin.
 * Il ne sert que si `EXPO_PUBLIC_PREMIUM_DEMO` vaut 1, jamais dans une version publiée. L'écran Premium le signale.
 */
export const DEMO = process.env.EXPO_PUBLIC_PREMIUM_DEMO === '1';
const KEY = 'sc:premium-demo';
const DAY = 86_400_000;

const OFFERS: Offer[] = [
  { id: 'ANNUAL', kind: 'ANNUAL', price: '29,99\u00a0€', perMonth: '2,50\u00a0€', trial: null, saving: 16 },
  { id: 'MONTHLY', kind: 'MONTHLY', price: '2,99\u00a0€', perMonth: null, trial: null, saving: null },
];

type Saved = { kind: Offer['kind']; at: number };
const apply = (s: Saved | null) => {
  const until = s ? s.at + (s.kind === 'ANNUAL' ? 7 : 30) * DAY : 0;
  setMembership(s && until > Date.now() ? { access: 'premium', trial: s.kind === 'ANNUAL', until, renews: false } : { access: 'free' });
};

export async function startDemo() {
  setMembership({ access: 'unknown' });
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  apply(raw ? (JSON.parse(raw) as Saved) : null);
}
export const demoOffers = async (): Promise<Offer[]> => OFFERS.map((o) => (o.kind === 'ANNUAL' ? { ...o, trial: plural(7, 'jour') } : o));
export async function demoPurchase({ kind }: Offer) {
  const saved: Saved = { kind, at: Date.now() };
  await AsyncStorage.setItem(KEY, JSON.stringify(saved));
  apply(saved);
  return 'done' as const;
}
/** Revient à la version gratuite, pour refaire l'essai. */
export async function stopDemo() {
  await AsyncStorage.removeItem(KEY);
  apply(null);
}
