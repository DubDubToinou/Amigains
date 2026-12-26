/** Disques olympiques, du plus lourd au plus léger, avec leurs couleurs habituelles. */
export const PLATES = [
  { kg: 25, color: '#C8202F' },
  { kg: 20, color: '#1F5FBF' },
  { kg: 15, color: '#F2B705' },
  { kg: 10, color: '#2B8A4B' },
  { kg: 5, color: '#E8EAED' },
  { kg: 2.5, color: '#3A4047' },
  { kg: 1.25, color: '#9AA3AD' },
] as const;

/** Disques à charger de chaque côté. `missing` : ce qui ne peut pas être composé, au total. */
export function platesPerSide(totalKg: number, barKg: number): { plates: number[]; missing: number } {
  let side = (totalKg - barKg) / 2;
  if (side <= 0) return { plates: [], missing: 0 };
  const plates: number[] = [];
  for (const { kg } of PLATES) {
    while (side >= kg - 1e-9) {
      plates.push(kg);
      side -= kg;
    }
  }
  return { plates, missing: Math.round(side * 2 * 100) / 100 };
}
