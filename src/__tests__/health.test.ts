import { dayStart } from '@/lib/format';
import { sleepMinutes } from '@/lib/sleep';

const iso = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();
const span = (d1: number, h1: number, d2: number, h2: number) => ({ from: Date.parse(iso(d1, h1)), to: Date.parse(iso(d2, h2)) });

test('deux appareils qui notent la même nuit ne la comptent pas deux fois', () => {
  const midnight = dayStart('2026-12-22');
  expect(sleepMinutes([span(21, 23, 22, 6), span(21, 22, 22, 5)], midnight)).toBe(8 * 60);
  expect(sleepMinutes([span(22, 22, 23, 6)], midnight)).toBeNull();
  expect(sleepMinutes([], midnight)).toBeNull();
});

test('Health Connect : phases éveillées retirées, mesure refusée laissée vide', async () => {
  jest.doMock('react-native-health-connect', () => ({
    initialize: async () => true,
    getGrantedPermissions: async () => [{ recordType: 'Steps' }, { recordType: 'SleepSession' }],
    readRecords: async () => ({
      records: [{
        startTime: iso(21, 23), endTime: iso(22, 7),
        stages: [{ stage: 4, startTime: iso(21, 23), endTime: iso(22, 3) }, { stage: 1, startTime: iso(22, 3), endTime: iso(22, 4) }, { stage: 5, startTime: iso(22, 4), endTime: iso(22, 7) }],
      }],
    }),
    aggregateRecord: async () => ({ COUNT_TOTAL: 8421 }),
  }));
  const { readHealth } = jest.requireActual<typeof import('@/lib/health.android')>('@/lib/health.android');
  expect(await readHealth(['2026-12-22'])).toEqual([{ date: '2026-12-22', steps: 8421, sleepMin: 420, restingHr: null }]);
});

test('Apple Santé : temps au lit ignoré, valeurs arrondies', async () => {
  jest.doMock('@kingstinct/react-native-healthkit', () => ({
    queryCategorySamples: async () => [
      { value: 0, startDate: new Date(iso(21, 22)), endDate: new Date(iso(22, 7)) },
      { value: 3, startDate: new Date(iso(21, 23)), endDate: new Date(iso(22, 6)) },
    ],
    queryStatisticsForQuantity: async (id: string) =>
      id.includes('Step') ? { sumQuantity: { quantity: 5000.4 } } : { averageQuantity: { quantity: 57.6 } },
  }));
  const { readHealth } = jest.requireActual<typeof import('@/lib/health.ios')>('@/lib/health.ios');
  expect(await readHealth(['2026-12-22'])).toEqual([{ date: '2026-12-22', steps: 5000, sleepMin: 420, restingHr: 58 }]);
});
