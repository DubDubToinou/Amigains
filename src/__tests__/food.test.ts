import { FOODS } from '@/data/foods';
import { parseProduct, proteinFor, searchFoods, suggestions, weeklyChange, weightTrend } from '@/lib/food';
import { supplementReminders } from '@/lib/supplements';
import type { Meal, Supplement } from '@/lib/types';

import { three, workout } from './helpers';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const meal = (d: number, h: number, name: string, protein = 20): Meal => ({
  id: `${d}${h}${name}`, date: `2026-12-${d}`, at: at(d, h), name, protein, kcal: null,
});

test('aliments plausibles et recherche sans accent', () => {
  for (const x of FOODS) expect(x.protein * 4).toBeLessThanOrEqual(x.kcal * 1.15 + 5);
  expect(searchFoods('oeufs dur')[0]?.name).toBe('Œufs durs');
  expect(proteinFor(75)).toBe(120);
});

test('en un geste : hier au même moment, puis les favoris, sans ce qui est déjà noté', () => {
  const meals = [meal(25, 20, 'Omelette'), meal(26, 20, 'Saumon'), meal(26, 8, 'Skyr'), meal(24, 13, 'Bowl')];
  expect(suggestions(meals, ['Bowl'], at(27, 19)).map((x) => [x.name, x.why])).toEqual([
    ['Saumon', 'Comme hier'], ['Bowl', 'Un de tes favoris'],
  ]);
  expect(suggestions([...meals, meal(27, 19, 'Saumon')], [], at(27, 20))).toEqual([]);
});

test('produit scanné : valeurs manquantes ou absurdes refusées', () => {
  expect(parseProduct({ product: { product_name: 'Skyr', nutriments: { proteins_100g: 10, 'energy-kcal_100g': 60 }, serving_quantity: '150' } }))
    .toEqual({ name: 'Skyr', protein: 10, kcal: 60, portion: 150 });
  expect(parseProduct({ product: { product_name: 'X', nutriments: {} } })).toBeNull();
  expect(parseProduct({ product: { nutriments: { proteins_100g: 900 } } })).toBeNull();
  expect(parseProduct(null)).toBeNull();
});

test('tendance : un pic d’un jour ne la bouge presque pas', () => {
  const days = Array.from({ length: 29 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}`, kg: 80 }));
  const spike = weightTrend([...days, { date: '2026-11-30', kg: 83 }]).at(-1)!.kg;
  expect(spike).toBeLessThan(80.5);
  const fast = days.map((d, i) => ({ ...d, kg: 80 - i * 0.2 }));
  expect(weeklyChange(fast)!).toBeLessThan(-1);
  expect(weeklyChange(days.slice(0, 5))).toBeNull();
});

test('compléments : le rappel du jour disparaît une fois pris, et suit la fin de séance', () => {
  const fixed: Supplement = { id: 'd', name: 'Vitamine D', dose: '', when: { type: 'heure', hour: 8, minute: 0 }, stock: null };
  const after: Supplement = { id: 'w', name: 'Whey', dose: 'une dose', when: { type: 'apres-seance' }, stock: 3 };
  const now = at(27, 7);
  expect(supplementReminders([fixed], [], [], now)[0].at).toBe(at(27, 8));
  expect(supplementReminders([fixed], [{ supplementId: 'd', date: '2026-12-27', at: now }], [], now)[0].at).toBe(at(28, 8));
  expect(supplementReminders([after], [], [], now)).toEqual([]);
  const w = workout(new Date(at(27, 6)), [three()]);
  expect(supplementReminders([after], [], [w], w.endedAt)).toMatchObject([{ at: w.endedAt + 600000, body: expect.stringContaining('3 doses') }]);
  expect(supplementReminders(Array.from({ length: 10 }, (_, i) => ({ ...fixed, id: String(i) })), [], [], now).length).toBeLessThanOrEqual(48);
});
