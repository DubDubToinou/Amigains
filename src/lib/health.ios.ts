import { Linking } from 'react-native';

import { addDays, dayStart } from './format';
import type { HealthAccess } from './health';
import { sleepMinutes, type Span } from './sleep';
import type { HealthDay } from './types';

export const HEALTH_SOURCE: string | null = 'Apple Santé';

// Chargé à la demande : le module natif n'existe pas dans Expo Go, et l'app doit quand même s'ouvrir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const kit = async () => require('@kingstinct/react-native-healthkit') as typeof import('@kingstinct/react-native-healthkit');

const STEPS = 'HKQuantityTypeIdentifierStepCount';
const HEART = 'HKQuantityTypeIdentifierRestingHeartRate';
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';
/** Endormi, léger, profond, paradoxal. Au lit (0) et éveillé (2) ne comptent pas. */
const ASLEEP = [1, 3, 4, 5];

export async function connectHealth(): Promise<HealthAccess> {
  try {
    const k = await kit();
    if (!k.isHealthDataAvailable()) return 'missing';
    // Apple ne dit jamais si la lecture a été refusée : on le voit seulement à l'absence de mesures.
    await k.requestAuthorization({ toRead: [STEPS, HEART, SLEEP] });
    return 'ok';
  } catch {
    return 'missing';
  }
}

/** Jours au format AAAA-MM-JJ. */
export async function readHealth(days: string[]): Promise<HealthDay[]> {
  const k = await kit();
  const sorted = [...days].sort();
  const startDate = new Date(dayStart(sorted[0]) - 6 * 3_600_000);
  const nights = await k.queryCategorySamples(SLEEP, { limit: 0, ascending: true, filter: { date: { startDate, endDate: new Date() } } });
  const spans: Span[] = nights
    .filter((n) => ASLEEP.includes(Number(n.value)))
    .map((n) => ({ from: n.startDate.getTime(), to: n.endDate.getTime() }));
  return Promise.all(
    sorted.map(async (date) => {
      const filter = { date: { startDate: new Date(dayStart(date)), endDate: new Date(dayStart(addDays(date, 1))) } };
      const [steps, heart] = await Promise.all([
        k.queryStatisticsForQuantity(STEPS, ['cumulativeSum'], { filter, unit: 'count' }),
        k.queryStatisticsForQuantity(HEART, ['discreteAverage'], { filter, unit: 'count/min' }),
      ]);
      const [s, h] = [steps.sumQuantity?.quantity, heart.averageQuantity?.quantity];
      return { date, steps: s ? Math.round(s) : null, sleepMin: sleepMinutes(spans, dayStart(date)), restingHr: h ? Math.round(h) : null };
    }),
  );
}

export const openHealthSettings = () => void Linking.openURL('x-apple-health://').catch(() => {});
