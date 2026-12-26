import { rankRange } from '@/lib/ranking';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();

test('la semaine va du lundi au dimanche, même à cheval sur deux années', () => {
  expect(rankRange('week', at(2026, 12, 27, 23))).toEqual({ from: '2026-12-21', to: '2026-12-27' });
  expect(rankRange('week', at(2027, 1, 1))).toEqual({ from: '2026-12-28', to: '2027-01-03' });
});
test('le mois couvre tous ses jours, année bissextile comprise', () => {
  expect(rankRange('month', at(2028, 2, 29))).toEqual({ from: '2028-02-01', to: '2028-02-29' });
  expect(rankRange('month', at(2026, 12, 31, 23))).toEqual({ from: '2026-12-01', to: '2026-12-31' });
});
test("l'année va du 1er janvier au 31 décembre", () => {
  expect(rankRange('year', at(2027, 1, 1, 0))).toEqual({ from: '2027-01-01', to: '2027-12-31' });
});
