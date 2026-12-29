import { PLATES, PREMIUM_PLATES, PREMIUM_WEEK, premiumWeekEnd, SHOP } from '@/lib/economy';
import { PROGRAMS } from '@/data/programs';
import { allowedPeriod, buttonLabel, membershipOf, offersOf, openQuests, programLocked, routinesFull, seasonLocked, supplementsFull, termsOf, trialOf, type StorePackage } from '@/lib/premium';

const pack = (packageType: string, price: number, days = 0): StorePackage => ({
  identifier: packageType, packageType,
  product: {
    identifier: packageType.toLowerCase(), price, priceString: `${price.toFixed(2).replace('.', ',')} €`, pricePerMonthString: '2,50 €',
    introPrice: days ? { price: 0, periodUnit: 'DAY', periodNumberOfUnits: days } : null,
  },
});
const right = (patch = {}) => ({
  managementURL: 'https://exemple.test',
  entitlements: { active: { premium: { expirationDate: '2027-01-10T00:00:00Z', willRenew: true, periodType: 'NORMAL', ...patch } } },
});

test('le statut suit le droit d’accès « premium »', () => {
  expect(membershipOf({ managementURL: null, entitlements: { active: {} } }).access).toBe('free');
  expect(membershipOf(right())).toMatchObject({ access: 'premium', trial: false, renews: true, until: Date.UTC(2027, 0, 10) });
  expect(membershipOf(right({ periodType: 'TRIAL' })).trial).toBe(true);
  expect(membershipOf(right({ expirationDate: null, willRenew: false })).until).toBeNull();
});

test('périodes longues et saisons suivantes réservées, le reste ouvert', () => {
  expect(allowedPeriod('all', true)).toBe('quarter');
  expect(allowedPeriod('week', true)).toBe('week');
  expect(allowedPeriod('all', false)).toBe('all');
  expect(seasonLocked(0, true)).toBe(false);
  expect(seasonLocked(1, true)).toBe(true);
  expect(seasonLocked(5, false)).toBe(false);
});

test('deux programmes et deux compléments gratuits, puis création réservée', () => {
  for (const full of [routinesFull, supplementsFull]) {
    expect([0, 1, 2, 5].map((n) => full(n, true))).toEqual([false, false, true, true]);
    expect(full(50, false)).toBe(false);
  }
});

test('un programme proposé reste gratuit en salle et à la maison', () => {
  expect(PROGRAMS.filter((p) => !programLocked(p.id, true)).map((p) => p.place)).toEqual(['salle', 'maison']);
  expect(PROGRAMS.some((p) => programLocked(p.id, false))).toBe(false);
});

test('sans Premium, aucun défi ne passe par le jour de repos ou la soirée', () => {
  const quests = (['etirement', 'meteo', 'soiree', 'repos', 'marche'] as const).map((kind) => ({ kind, target: 1, coins: 5 }));
  const plan = { date: '2026-12-27', mode: 'seance' as const, quests };
  expect(openQuests(plan, true).quests.map((q) => q.kind)).toEqual(['etirement', 'meteo']);
  expect(openQuests(plan, false)).toBe(plan);
});

test('offres : annuel d’abord, prix du magasin, essai seulement s’il est encore possible', () => {
  const list = [pack('LIFETIME', 49.99), pack('WEEKLY', 1), pack('MONTHLY', 2.99), pack('ANNUAL', 29.99, 7)];
  const offers = offersOf(list);
  expect(offers.map((o) => o.kind)).toEqual(['ANNUAL', 'MONTHLY']);
  expect(offers.map(buttonLabel)).toEqual(['Essayer 7 jours gratuitement', 'M’abonner pour 2,99 € par mois']);
  expect(termsOf(offers[0])).toContain('Gratuit pendant 7 jours, puis 29,99 € par an.');
  expect(offersOf(list, ['annual'])[0].trial).toBeNull();
});

test('économie de l’année : calculée sur les vrais prix, jamais arrondie au-dessus, absente sinon', () => {
  const saving = (year: number, month?: number) => offersOf([pack('ANNUAL', year), ...(month ? [pack('MONTHLY', month)] : [])])[0].saving;
  expect(saving(29.99, 2.99)).toBe(16);
  expect(saving(29.99)).toBeNull();
  expect(saving(40, 2.99)).toBeNull();
  expect(offersOf([pack('MONTHLY', 2.99)])[0].saving).toBeNull();
});

test('essai : une semaine se lit 7 jours, un tarif réduit n’est pas un essai', () => {
  expect(trialOf({ price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 })).toBe('7 jours');
  expect(trialOf({ price: 1, periodUnit: 'MONTH', periodNumberOfUnits: 1 })).toBeNull();
  expect(trialOf(null)).toBeNull();
});

test('les disques Premium ont leurs couleurs et ne s’achètent pas en jetons', () => {
  for (const { id } of PREMIUM_PLATES) {
    expect(PLATES[id]).toHaveLength(3);
    expect(SHOP.some((x) => x.id === id)).toBe(false);
  }
});

test('semaines en jetons : sept jours, à la suite si la précédente court encore', () => {
  const day = 86_400_000;
  const week = (d: number) => ({ id: String(d), item: PREMIUM_WEEK.id, price: PREMIUM_WEEK.price, at: d * day });
  expect(premiumWeekEnd([])).toBe(0);
  expect(premiumWeekEnd([{ ...week(1), item: 'bouclier' }])).toBe(0);
  expect(premiumWeekEnd([week(10)])).toBe(17 * day);
  expect(premiumWeekEnd([week(12), week(10)])).toBe(24 * day);
  expect(premiumWeekEnd([week(10), week(30)])).toBe(37 * day);
});
