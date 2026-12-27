import { AVATAR, CLOTH_SLOTS, DEFAULT_LOOK, SLOTS, type AvatarItem, type AvatarSlot, type Look } from '@/data/avatar';

import type { Purchase } from './types';

export const itemsOf = (slot: AvatarSlot): AvatarItem[] => AVATAR[slot];
export const itemOf = (slot: AvatarSlot, id: string): AvatarItem | undefined => itemsOf(slot).find((x) => x.id === id);
export const colorOf = (look: Look, slot: AvatarSlot) => itemOf(slot, look[slot])?.color ?? '#888888';

/** Nom de l'article dans la liste des achats. */
export const purchaseId = (slot: AvatarSlot, id: string) => `avatar:${CLOTH_SLOTS.includes(slot) ? 'couleur' : slot}:${id}`;

/** Avatar lu en ligne ou dans une ancienne sauvegarde : tout choix inconnu redevient celui de départ. */
export function readLook(raw: unknown): Look | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  return Object.fromEntries(
    SLOTS.map((s) => [s, typeof r[s] === 'string' && itemOf(s, r[s]) ? r[s] : DEFAULT_LOOK[s]]),
  ) as Look;
}

export type ToPay = { slot: AvatarSlot; item: AvatarItem };
export const owns = (purchases: Purchase[], slot: AvatarSlot, item: AvatarItem) =>
  !item.price || purchases.some((p) => p.item === purchaseId(slot, item.id));

/** Articles portés à l'essai et pas encore achetés. */
export function unpaid(look: Look, purchases: Purchase[]): ToPay[] {
  // La même couleur sur deux vêtements ne se paie qu'une fois.
  const list = new Map<string, ToPay>();
  for (const slot of SLOTS) {
    const item = itemOf(slot, look[slot]);
    if (item && !owns(purchases, slot, item)) list.set(purchaseId(slot, item.id), { slot, item });
  }
  return [...list.values()];
}

export const totalOf = (list: ToPay[]) => list.reduce((n, x) => n + x.item.price, 0);

/** Tirage au hasard parmi ce que la personne possède. Le corps ne change pas. */
export function shuffle(look: Look, purchases: Purchase[], random = Math.random): Look {
  const fixed: AvatarSlot[] = ['shape', 'build', 'skin', 'eyes'];
  return Object.fromEntries(
    SLOTS.map((s) => {
      const mine = itemsOf(s).filter((x) => owns(purchases, s, x));
      return [s, fixed.includes(s) ? look[s] : mine[Math.floor(random() * mine.length)].id];
    }),
  ) as Look;
}
