import { localized } from '@/i18n';

import { dayKey } from './format';
import { shiftDeadline } from './pause';
import type { Bet, Pause, Purchase, Workout } from './types';

export type ShopItem = { id: string; kind: 'bouclier' | 'disques'; name: string; hint: string; price: number };

export const SHOP: ShopItem[] = localized([
  { id: 'bouclier', kind: 'bouclier', name: 'Bouclier de streak', hint: 'Protège une semaine manquée, tout seul', price: 200 },
  { id: 'cuivre', kind: 'disques', name: 'Disques cuivre', hint: '', price: 150 },
  { id: 'glacier', kind: 'disques', name: 'Disques glacier', hint: '', price: 150 },
  { id: 'degrade', kind: 'disques', name: 'Disques dégradés', hint: '', price: 300 },
  { id: 'neon', kind: 'disques', name: 'Disques néon', hint: '', price: 300 },
], ['name', 'hint']);
/** Disques compris dans Premium. Les jetons ne les achètent pas. */
export const PREMIUM_PLATES = localized([{ id: 'emeraude', name: 'Disques émeraude' }, { id: 'aurore', name: 'Disques aurore' }], ['name']);
/**
 * Une semaine de Premium, payée en jetons. À trois séances par semaine on gagne environ 440 jetons, hors badges :
 * il faut donc trois à quatre semaines régulières pour s'en offrir une.
 */
export const PREMIUM_WEEK = localized({ id: 'semaine-premium', name: 'Une semaine de Premium', price: 1500, days: 7 }, ['name']);

/** Fin des semaines achetées. Une semaine prise avant la fin de la précédente s'ajoute à la suite. */
export const premiumWeekEnd = (purchases: Purchase[]): number =>
  purchases.filter((x) => x.item === PREMIUM_WEEK.id).map((x) => x.at).sort((a, b) => a - b)
    .reduce((end, at) => Math.max(end, at) + PREMIUM_WEEK.days * 86_400_000, 0);

/** Un encouragement doré reste en haut des commentaires. */
export const GOLD_COMMENT = 30;
export const MAX_SHIELDS = 2;

/** Couleurs des trois disques, du plus petit au plus grand. */
export const PLATES: Record<string, [string, string, string]> = {
  or: ['#F2C230', '#F2C230', '#F2C230'],
  cuivre: ['#FF9A4D', '#FF9A4D', '#FF9A4D'],
  glacier: ['#6FDCE3', '#6FDCE3', '#6FDCE3'],
  degrade: ['#6FDCE3', '#2BD98A', '#F2C230'],
  neon: ['#F2C230', '#FF7A6E', '#2BD98A'],
  emeraude: ['#A8F5CF', '#2BD98A', '#1FA86B'],
  aurore: ['#B79CFF', '#FF8FB8', '#F2C230'],
};

/** Fin d'un duel : le gagnant, et l'autre s'il a progressé. */
export const DUEL_COINS = { win: 80, progress: 40 };

/** Offert à la première ouverture, pour choisir son avatar. L'identifiant empêche de le recevoir deux fois sur un même compte. */
export const WELCOME = { id: 'bienvenue', coins: 150 };

/** Un nouvel inscrit entre un code et termine sa première séance : l'un et l'autre gagnent. Dix invités au plus. */
export const INVITE_COINS = { host: 100, guest: 50, max: 10 };

/** Chaque niveau atteint rapporte des jetons, et davantage tous les cinq niveaux. */
export const levelBonus = (level: number): number => (level < 2 ? 0 : level % 5 ? 50 : 200);
/** Total reçu pour tous les niveaux jusqu'à celui-ci. */
export const levelCoins = (level: number) => Array.from({ length: level }, (_, i) => levelBonus(i + 1)).reduce((n, x) => n + x, 0);

export const STAKES = [50, 100, 150, 300];

export type BetState = { status: 'running' | 'won' | 'lost'; done: number; deadline: string };

/** Le pari est gagné dès que le compte y est, et perdu seulement une fois l'échéance passée. */
export function betState(bet: Bet, sessions: Workout[], pauses: Pause[], today: string): BetState {
  const deadline = shiftDeadline(bet.deadline, dayKey(bet.at), pauses, today);
  const done = sessions.filter((w) => w.startedAt >= bet.at && dayKey(w.startedAt) <= deadline).length;
  return { done, deadline, status: done >= bet.target ? 'won' : today > deadline ? 'lost' : 'running' };
}
