import { useSyncExternalStore } from 'react';

import { localized, tr } from '@/i18n';

import { plural } from './format';
import type { Period } from './stats';
import type { DayPlan, QuestKind } from './types';

/** Nom du droit d'accès créé dans RevenueCat. */
export const ENTITLEMENT = 'premium';

/**
 * `off` : la vente n'est pas configurée, tout est ouvert.
 * `unknown` : le magasin n'a pas encore répondu. On n'enferme personne dehors en attendant.
 */
export type Access = 'off' | 'unknown' | 'free' | 'premium';

export type Membership = {
  access: Access;
  trial: boolean;
  /** Fin de la période payée, `null` pour un achat à vie. */
  until: number | null;
  renews: boolean;
  /** Page du magasin où résilier. */
  manageUrl: string | null;
};

const none: Membership = { access: 'off', trial: false, until: null, renews: false, manageUrl: null };
let current: Membership & { /** Fin de la semaine achetée en jetons, `null` sans semaine en cours. */ weekUntil: number | null } = { ...none, weekUntil: null };
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export function setMembership(next: Partial<Membership> & { access: Access }) {
  current = { ...none, ...next, weekUntil: current.weekUntil };
  listeners.forEach((l) => l());
}
export function setPremiumWeek(weekUntil: number | null) {
  if (current.weekUntil === weekUntil) return;
  current = { ...current, weekUntil };
  listeners.forEach((l) => l());
}
const getMembership = () => current;

export function usePremium() {
  const m = useSyncExternalStore(subscribe, getMembership, getMembership);
  return { ...m, locked: m.access === 'free' && !m.weekUntil, onSale: m.access !== 'off' };
}

/** Partie des réponses de RevenueCat utilisée ici. */
export type StoreInfo = {
  managementURL: string | null;
  entitlements: { active: Record<string, { expirationDate: string | null; willRenew: boolean; periodType: string } | undefined> };
};

export function membershipOf(info: StoreInfo): Membership {
  const right = info.entitlements.active[ENTITLEMENT];
  if (!right) return { ...none, access: 'free' };
  return {
    access: 'premium', trial: right.periodType === 'TRIAL', renews: right.willRenew, manageUrl: info.managementURL,
    until: right.expirationDate ? Date.parse(right.expirationDate) : null,
  };
}

// ---------------------------------------------------------------- Ce qui est réservé

const PREMIUM_PERIODS: Period[] = ['year', 'all'];
export const periodLocked = (period: Period, locked: boolean) => locked && PREMIUM_PERIODS.includes(period);
/** Période affichée : la plus longue période gratuite remplace une période réservée. */
export const allowedPeriod = (period: Period, locked: boolean): Period => (periodLocked(period, locked) ? 'quarter' : period);

/** La première saison est offerte, et une saison commencée se termine toujours. */
export const seasonLocked = (seasons: number, locked: boolean) => locked && seasons > 0;

export const FREE_ROUTINES = 3;
/** Au-delà de trois, seule la création est réservée : les programmes existants restent utilisables. */
export const routinesFull = (count: number, locked: boolean) => locked && count >= FREE_ROUTINES;

/** Défis qui passent par « Mon quotidien » : sans Premium, ils seraient impossibles à finir. */
const DAILY_LIFE: QuestKind[] = ['repos', 'marche', 'meteo', 'soiree'];
export const openQuests = (plan: DayPlan, locked: boolean): DayPlan =>
  (locked ? { ...plan, quests: plan.quests.filter((q) => !DAILY_LIFE.includes(q.kind)) } : plan);

// ---------------------------------------------------------------- Offres

export type OfferKind = 'ANNUAL' | 'MONTHLY' | 'LIFETIME';
const KINDS: OfferKind[] = ['ANNUAL', 'MONTHLY', 'LIFETIME'];

export type StorePackage = {
  identifier: string;
  packageType: string;
  product: {
    identifier: string;
    priceString: string;
    pricePerMonthString: string | null;
    introPrice: { price: number; periodUnit: string; periodNumberOfUnits: number } | null;
  };
};

export type Offer = { id: string; kind: OfferKind; price: string; perMonth: string | null; trial: string | null };

const UNITS: Record<string, [string, string]> = {
  DAY: ['jour', 'jours'], WEEK: ['semaine', 'semaines'], MONTH: ['mois', 'mois'], YEAR: ['an', 'ans'],
};

/** Durée de l'essai gratuit en toutes lettres, `null` si l'offre n'en a pas. */
export function trialOf(intro: StorePackage['product']['introPrice']): string | null {
  const unit = intro && UNITS[intro.periodUnit];
  if (!unit || intro.price > 0) return null;
  // Les magasins écrivent « 1 semaine » pour 7 jours.
  return intro.periodUnit === 'WEEK' ? plural(intro.periodNumberOfUnits * 7, 'jour') : plural(intro.periodNumberOfUnits, ...unit);
}

/** Les prix viennent toujours du magasin, dans la monnaie de la personne. `noTrial` : produits dont l'essai est déjà utilisé. */
export function offersOf(packages: StorePackage[], noTrial: string[] = []): Offer[] {
  return KINDS.flatMap((kind) => {
    const p = packages.find((x) => x.packageType === kind);
    if (!p) return [];
    return [{
      id: p.identifier, kind, price: p.product.priceString,
      perMonth: kind === 'ANNUAL' ? p.product.pricePerMonthString : null,
      trial: kind === 'LIFETIME' || noTrial.includes(p.product.identifier) ? null : trialOf(p.product.introPrice),
    }];
  });
}

const EVERY: Record<OfferKind, string> = localized({ ANNUAL: ' par an', MONTHLY: ' par mois', LIFETIME: '' });

export function buttonLabel(o: Offer): string {
  if (o.kind === 'LIFETIME') return tr('Acheter pour {0}', o.price);
  return o.trial ? tr('Essayer {0} gratuitement', o.trial) : tr('M’abonner pour {0}{1}', o.price, EVERY[o.kind]);
}

export function termsOf(o: Offer): string {
  if (o.kind === 'LIFETIME') return tr('{0}, une seule fois. Pas d’abonnement.', o.price);
  const price = `${o.price}${EVERY[o.kind]}`;
  return tr('{0}. L’abonnement se renouvelle tout seul. ', o.trial ? tr('Gratuit pendant {0}, puis {1}', o.trial, price) : price)
    + tr('Tu peux l’arrêter quand tu veux dans les réglages de ton magasin d’applications, au moins 24 heures avant le renouvellement.');
}
