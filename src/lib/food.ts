import { normalize } from '@/data/catalog';
import { FOODS, type Food } from '@/data/foods';
import { getLanguage, inEveryLanguage, localized, tr } from '@/i18n';

import { addDays, dayKey } from './format';
import type { BodyWeight, Meal } from './types';

/** Repère pour un adulte en bonne santé qui fait de la musculation (synthèse PMC5867436). */
export const PROTEIN_PER_KG = 1.6;
export const proteinFor = (kg: number) => Math.round((kg * PROTEIN_PER_KG) / 5) * 5;

export const mealsOf = (meals: Meal[], date: string) => meals.filter((m) => m.date === date).sort((a, b) => a.at - b.at);
export const proteinToday = (meals: Meal[], date: string) => Math.round(mealsOf(meals, date).reduce((n, m) => n + m.protein, 0));

const SLOTS = localized([
  { until: 11, name: 'Petit-déjeuner', habit: 'le matin' }, { until: 15, name: 'Déjeuner', habit: 'le midi' },
  { until: 18, name: 'Collation', habit: 'l’après-midi' }, { until: 24, name: 'Dîner', habit: 'le soir' },
], ['name', 'habit']);
export const slotOf = (at: number) => SLOTS.find((s) => new Date(at).getHours() < s.until)!;

export type Suggestion = Pick<Meal, 'name' | 'protein' | 'kcal'> & { why: string };

/** Repas à ajouter en un geste : ceux d'hier au même moment, les favoris, puis les habitudes du créneau. */
export function suggestions(meals: Meal[], favorites: string[], now: number): Suggestion[] {
  const slot = slotOf(now);
  const yesterday = addDays(dayKey(now), -1);
  const eaten = new Set(mealsOf(meals, dayKey(now)).map((m) => m.name));
  const latest = (name: string) => meals.filter((m) => m.name === name).at(-1);
  const counts = new Map<string, number>();
  for (const m of meals) if (slotOf(m.at) === slot) counts.set(m.name, (counts.get(m.name) ?? 0) + 1);
  const picked = new Map<string, string>();
  for (const m of mealsOf(meals, yesterday)) if (slotOf(m.at) === slot) picked.set(m.name, tr('Comme hier'));
  for (const name of favorites) if (!picked.has(name)) picked.set(name, tr('Un de tes favoris'));
  for (const [name, n] of [...counts].sort((a, b) => b[1] - a[1])) if (n >= 2 && !picked.has(name)) picked.set(name, tr('Souvent {0}', slot.habit));
  return [...picked].flatMap(([name, why]) => {
    const m = latest(name);
    return m && !eaten.has(name) ? [{ name, why, protein: m.protein, kcal: m.kcal }] : [];
  }).slice(0, 4);
}

export function searchFoods(query: string): Food[] {
  const words = normalize(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  return FOODS.filter((x) => words.every((w) => inEveryLanguage(x.name).some((n) => normalize(n).includes(w)))).slice(0, 6);
}

export const forGrams = (x: { protein: number; kcal: number | null }, grams: number) => ({
  protein: Math.round((x.protein * grams) / 10) / 10,
  kcal: x.kcal === null ? null : Math.round((x.kcal * grams) / 100),
});

export type Product = { name: string; protein: number; kcal: number | null; portion: number };

/** Lit la réponse d'Open Food Facts. Les valeurs y sont déclarées pour 100 g. */
export function parseProduct(json: unknown): Product | null {
  const p = (json as { product?: Record<string, unknown> } | null)?.product;
  const n = p?.nutriments as Record<string, unknown> | undefined;
  const protein = Number(n?.proteins_100g);
  if (!p || !n || n.proteins_100g === undefined || !(protein >= 0 && protein <= 100)) return null;
  const kcal = Number(n['energy-kcal_100g']);
  const portion = Number(p.serving_quantity);
  return {
    name: String((getLanguage() === 'fr' && p.product_name_fr) || p.product_name || p.product_name_fr || tr('Produit scanné')).slice(0, 60), protein,
    kcal: n['energy-kcal_100g'] !== undefined && kcal >= 0 && kcal <= 950 ? kcal : null,
    portion: portion > 0 && portion <= 1000 ? portion : 100,
  };
}

export async function fetchProduct(code: string): Promise<Product | null> {
  if (!/^\d{8,14}$/.test(code)) return null;
  const r = await fetch(
    `https://world.openfoodfacts.org/api/v2/product/${code}?fields=product_name,product_name_fr,nutriments,serving_quantity`,
  );
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('fetch');
  return parseProduct(await r.json());
}

// ---------------------------------------------------------------- Finesse

const DAY = 86400000;
const at = (w: BodyWeight) => Date.parse(`${w.date}T12:00:00`);

/** Poids lissé : chaque pesée tire doucement la courbe, d'autant plus qu'elle arrive après une longue absence. */
export function weightTrend(weights: BodyWeight[]): { at: number; kg: number }[] {
  let kg = weights[0]?.kg ?? 0;
  return weights.map((w, i) => {
    const gap = i ? (at(w) - at(weights[i - 1])) / DAY : 0;
    kg += (w.kg - kg) * (1 - 0.88 ** gap);
    return { at: at(w), kg };
  });
}

/** Variation par semaine, en % du poids, sur les quatre dernières semaines. `null` sans deux semaines de recul. */
export function weeklyChange(weights: BodyWeight[]): number | null {
  const t = weightTrend(weights);
  const last = t.at(-1);
  if (!last) return null;
  const from = t.find((p) => last.at - p.at <= 28 * DAY && last.at - p.at >= 14 * DAY);
  if (!from) return null;
  return ((last.kg - from.kg) / from.kg) * 100 / ((last.at - from.at) / (7 * DAY));
}
/** Au-delà, une perte de poids coûte surtout du muscle et de l'énergie. */
export const MAX_LOSS = 1;
