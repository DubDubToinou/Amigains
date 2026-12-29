import { Platform } from 'react-native';
import Purchases, { INTRO_ELIGIBILITY_STATUS, PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';

import { tr } from '@/i18n';

import { getAuth, onAuth } from './auth';
import { DEMO, demoOffers, demoPurchase, startDemo } from './demo';
import { membershipOf, offersOf, setMembership, type Offer, type StoreInfo } from './premium';

/** Clés publiques de RevenueCat. Sans clé, rien n'est vendu et rien n'est réservé. */
const key = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY : process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

let started = false;
let packages: PurchasesPackage[] = [];
const apply = (info: StoreInfo) => setMembership(membershipOf(info));

/** À appeler une fois au lancement. */
export function startPurchases() {
  if (started) return;
  if (DEMO) return void startDemo();
  if (!key) return;
  started = true;
  setMembership({ access: 'unknown' });
  Purchases.configure({ apiKey: key });
  Purchases.addCustomerInfoUpdateListener(apply);
  onAuth(followAccount);
  followAccount();
}

/** Les changements de compte passent l'un après l'autre. */
let queue: Promise<unknown> = Promise.resolve();
function followAccount() {
  queue = queue.then(identify).catch(() => {}); // Hors ligne : RevenueCat garde le dernier statut connu.
}

/** L'achat suit le compte Amigains, pour être retrouvé sur un autre téléphone. Seul l'identifiant part, jamais l'e-mail. */
async function identify() {
  const { ready, session } = getAuth();
  if (!ready) return;
  if (session) {
    if ((await Purchases.getAppUserID()) !== session.user.id) return apply((await Purchases.logIn(session.user.id)).customerInfo);
  } else if (!(await Purchases.isAnonymous())) return apply(await Purchases.logOut());
  apply(await Purchases.getCustomerInfo());
}

export async function fetchOffers(): Promise<Offer[]> {
  if (DEMO) return demoOffers();
  packages = (await Purchases.getOfferings()).current?.availablePackages ?? [];
  // Google ne renvoie que les essais encore possibles. Chez Apple, il faut le demander.
  const used = Platform.OS === 'ios'
    ? await Purchases.checkTrialOrIntroductoryPriceEligibility(packages.map((p) => p.product.identifier)).catch(() => null)
    : {};
  const noTrial = packages.map((p) => p.product.identifier).filter((id) =>
    used === null || (used[id] && used[id].status !== INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE));
  return offersOf(packages, noTrial);
}

export type PurchaseResult = 'done' | 'cancelled' | 'pending';

export async function purchase(offer: Offer): Promise<PurchaseResult> {
  if (DEMO) return demoPurchase(offer);
  const chosen = packages.find((p) => p.identifier === offer.id);
  if (!chosen) throw new Error(tr('Offre introuvable'));
  try {
    const { customerInfo } = await Purchases.purchasePackage(chosen);
    apply(customerInfo);
    return membershipOf(customerInfo).access === 'premium' ? 'done' : 'pending';
  } catch (e) {
    const { code } = e as { code?: string };
    if (code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
    if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'pending';
    throw e;
  }
}

/** Renvoie `false` si le magasin ne connaît aucun achat. */
export async function restore(): Promise<boolean> {
  if (DEMO) return false;
  const info = await Purchases.restorePurchases();
  apply(info);
  return membershipOf(info).access === 'premium';
}
