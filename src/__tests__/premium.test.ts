import { PLATES, PREMIUM_PLATES, PREMIUM_WEEK, premiumWeekEnd, SHOP } from '@/lib/economy';
import { allowedPeriod, buttonLabel, membershipOf, offersOf, openQuests, routinesFull, seasonLocked, termsOf, trialOf, type StorePackage } from '@/lib/premium';

const pack = (packageType: string, priceString: string, days = 0): StorePackage => ({
  identifier: packageType, packageType,
  product: {
    identifier: packageType.toLowerCase(), priceString, pricePerMonthString: '1,67 €',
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

test('trois programmes gratuits, puis création réservée', () => {
  expect([0, 2, 3, 5].map((n) => routinesFull(n, true))).toEqual([false, false, true, true]);
  expect(routinesFull(50, false)).toBe(false);
});

test('sans Premium, aucun défi ne passe par « Mon quotidien »', () => {
  const quests = (['etirement', 'meteo', 'soiree', 'repos', 'marche'] as const).map((kind) => ({ kind, target: 1, coins: 5 }));
  const plan = { date: '2026-12-27', mode: 'seance' as const, quests };
  expect(openQuests(plan, true).quests.map((q) => q.kind)).toEqual(['etirement']);
  expect(openQuests(plan, false)).toBe(plan);
});

test('offres : annuel d’abord, prix du magasin, essai seulement s’il est encore possible', () => {
  const list = [pack('LIFETIME', '49,99 €'), pack('WEEKLY', '1 €'), pack('MONTHLY', '2,99 €'), pack('ANNUAL', '19,99 €', 7)];
  const offers = offersOf(list);
  expect(offers.map((o) => o.kind)).toEqual(['ANNUAL', 'MONTHLY', 'LIFETIME']);
  expect(offers.map(buttonLabel)).toEqual(['Essayer 7 jours gratuitement', 'M’abonner pour 2,99 € par mois', 'Acheter pour 49,99 €']);
  expect(termsOf(offers[0])).toContain('Gratuit pendant 7 jours, puis 19,99 € par an.');
  expect(termsOf(offers[2])).not.toContain('renouvelle');
  expect(offersOf(list, ['annual'])[0].trial).toBeNull();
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
