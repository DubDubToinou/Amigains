import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { supplementReminders } from './supplements';
import type { Intake, Supplement, Workout } from './types';

const REST = 'repos';
const REMINDER = 'rappel';
const SUPPLEMENT = 'complement';
const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    // Application ouverte : l'écran de séance signale déjà la fin du repos.
    handleNotification: async (n) => {
      const show = n.request.identifier !== REST;
      return { shouldPlaySound: show, shouldSetBadge: false, shouldShowBanner: show, shouldShowList: show };
    },
  });
}

export async function askPermission(): Promise<boolean> {
  if (!supported) return false;
  if (Platform.OS === 'android') {
    // Android n'affiche la demande qu'une fois un canal créé.
    await Notifications.setNotificationChannelAsync(REST, {
      name: 'Fin du repos',
      importance: Notifications.AndroidImportance.HIGH,
    });
    await Notifications.setNotificationChannelAsync(REMINDER, {
      name: "Rappels d'entraînement",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await Notifications.setNotificationChannelAsync(SUPPLEMENT, {
      name: 'Rappels de compléments',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return current.canAskAgain ? (await Notifications.requestPermissionsAsync()).granted : false;
}

async function schedule(identifier: string, at: number, title: string, body: string, channelId = identifier) {
  if (!supported) return;
  await Notifications.cancelScheduledNotificationAsync(identifier);
  if (at <= Date.now() || !(await Notifications.getPermissionsAsync()).granted) return;
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title, body, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId },
  });
}

const quiet = (p: Promise<unknown>) => void p.catch((e) => console.warn('Notification impossible', e));

/** Prévient à la fin du repos même téléphone verrouillé. `null` annule. */
export const syncRestAlert = (endsAt: number | null) =>
  quiet(schedule(REST, endsAt ?? 0, 'Repos terminé', "C'est reparti pour la série suivante."));

export const syncReminder = (at: number | null, body: string) =>
  quiet(schedule(REMINDER, at ?? 0, 'Ta séance t’attend', body));

let queue: Promise<unknown> = Promise.resolve();

/** Reprogramme tous les rappels de compléments. Les appels passent l'un après l'autre. */
export function syncSupplements(list: Supplement[], intakes: Intake[], workouts: Workout[]) {
  if (!supported) return;
  queue = queue.then(async () => {
    const old = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) => n.identifier.startsWith(`${SUPPLEMENT}:`));
    await Promise.all(old.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    for (const r of supplementReminders(list, intakes, workouts, Date.now())) await schedule(r.id, r.at, r.title, r.body, SUPPLEMENT);
  }).catch((e) => console.warn('Notification impossible', e));
}
