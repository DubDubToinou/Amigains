import { addDays, dayStart } from './format';
import type { HealthAccess } from './health';
import { sleepMinutes, type Span } from './sleep';
import type { HealthDay } from './types';

export const HEALTH_SOURCE: string | null = 'Health Connect';

// Chargé à la demande : le module natif n'existe pas dans Expo Go, et l'app doit quand même s'ouvrir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const kit = async () => require('react-native-health-connect') as typeof import('react-native-health-connect');
const TYPES = ['Steps', 'SleepSession', 'RestingHeartRate'] as const;
/** Dort, léger, profond, paradoxal. */
const ASLEEP = [2, 4, 5, 6];

export async function connectHealth(): Promise<HealthAccess> {
  try {
    const k = await kit();
    if ((await k.getSdkStatus()) !== k.SdkAvailabilityStatus.SDK_AVAILABLE || !(await k.initialize())) return 'missing';
    const given = await k.requestPermission(TYPES.map((recordType) => ({ accessType: 'read' as const, recordType })));
    return given.length ? 'ok' : 'refused';
  } catch {
    return 'missing';
  }
}

const iso = (ms: number) => new Date(ms).toISOString();

/** Jours au format AAAA-MM-JJ. Une mesure refusée reste vide, les autres arrivent quand même. */
export async function readHealth(days: string[]): Promise<HealthDay[]> {
  const k = await kit();
  await k.initialize();
  const given = (await k.getGrantedPermissions()).map((p) => p.recordType as string);
  const sorted = [...days].sort();
  const spans: Span[] = [];
  if (given.includes('SleepSession')) {
    const timeRangeFilter = { operator: 'between' as const, startTime: iso(dayStart(sorted[0]) - 6 * 3_600_000), endTime: iso(Date.now()) };
    const { records } = await k.readRecords('SleepSession', { timeRangeFilter });
    for (const r of records) {
      const parts = r.stages?.length ? r.stages.filter((x) => ASLEEP.includes(x.stage)) : [r];
      spans.push(...parts.map((x) => ({ from: Date.parse(x.startTime), to: Date.parse(x.endTime) })));
    }
  }
  const out: HealthDay[] = [];
  for (const date of sorted) {
    const timeRangeFilter = { operator: 'between' as const, startTime: iso(dayStart(date)), endTime: iso(dayStart(addDays(date, 1))) };
    const steps = given.includes('Steps') ? (await k.aggregateRecord({ recordType: 'Steps', timeRangeFilter })).COUNT_TOTAL : 0;
    const heart = given.includes('RestingHeartRate') ? (await k.aggregateRecord({ recordType: 'RestingHeartRate', timeRangeFilter })).BPM_AVG : 0;
    out.push({ date, steps: steps || null, sleepMin: sleepMinutes(spans, dayStart(date)), restingHr: heart ? Math.round(heart) : null });
  }
  return out;
}

export const openHealthSettings = () => void kit().then((k) => k.openHealthConnectSettings()).catch(() => {});
