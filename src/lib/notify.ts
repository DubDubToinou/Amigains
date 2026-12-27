import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { localized, tr } from '@/i18n';

import type { Planned } from './reminders';

const REST = 'repos';
/** Android fige les réglages d'un canal à sa création : pour les changer, il faut un nouvel identifiant. */
const REST_CHANNEL = 'fin-repos';
const supported = Platform.OS !== 'web';

/** Un canal Android par sujet : la personne peut aussi les couper un par un dans son téléphone. */
const CHANNELS = localized({
  [REST_CHANNEL]: 'Fin du repos',
  rappel: "Rappels d'entraînement",
  complement: 'Rappels de compléments',
  matin: 'Bilan du matin',
  soiree: 'Ma soirée',
  semaine: 'Bilan de la semaine',
  amis: 'Inviter un ami',
});
export type Topic = Exclude<keyof typeof CHANNELS, typeof REST_CHANNEL>;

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
    for (const [id, name] of Object.entries(CHANNELS))
      await Notifications.setNotificationChannelAsync(id, {
        name,
        ...(id === REST_CHANNEL
          ? { importance: Notifications.AndroidImportance.HIGH, enableVibrate: true, vibrationPattern: [0, 400, 200, 400] }
          : { importance: Notifications.AndroidImportance.DEFAULT }),
      });
    await Notifications.deleteNotificationChannelAsync('repos');
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return current.canAskAgain ? (await Notifications.requestPermissionsAsync()).granted : false;
}

/** Vrai si le téléphone laisse passer les notifications d'Amigains. */
export const isAllowed = async () => supported && (await Notifications.getPermissionsAsync()).granted;
export const openPhoneSettings = () => void Linking.openSettings().catch(() => {});

async function schedule({ id, at, title, body, url }: Planned, channelId: string) {
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title, body, sound: true, ...(url ? { data: { url } } : null) },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId },
  });
}

const failed = (e: unknown) => console.warn('Notification impossible', e);

/** Prévient à la fin du repos même téléphone verrouillé. `null` annule. */
export function syncRestAlert(endsAt: number | null) {
  if (!supported) return;
  void (async () => {
    await Notifications.cancelScheduledNotificationAsync(REST);
    if (endsAt && endsAt > Date.now() && (await isAllowed()))
      await schedule({ id: REST, at: endsAt, title: tr('Repos terminé'), body: tr('C\'est reparti pour la série suivante.') }, REST_CHANNEL);
  })().catch(failed);
}

let queue: Promise<unknown> = Promise.resolve();

/** Remplace toutes les notifications prévues d'un sujet. Les appels passent l'un après l'autre. */
export function syncTopic(topic: Topic, list: Planned[]) {
  if (!supported) return;
  queue = queue.then(async () => {
    const old = (await Notifications.getAllScheduledNotificationsAsync())
      .filter((n) => n.identifier === topic || n.identifier.startsWith(`${topic}:`));
    await Promise.all(old.map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)));
    if (!(await isAllowed())) return;
    for (const n of list) if (n.at > Date.now()) await schedule(n, topic);
  }).catch(failed);
}

/** Appelle `open` avec l'écran à montrer quand la personne touche une notification, même si elle a lancé l'app. */
export function onNotificationTap(open: (url: string) => void): () => void {
  if (!supported) return () => {};
  let last = '';
  const handle = (r: Notifications.NotificationResponse | null) => {
    if (!r) return;
    const { date, request } = r.notification;
    const key = `${request.identifier}:${date}`;
    if (key === last) return; // Au lancement, la même réponse peut arriver deux fois.
    last = key;
    Notifications.clearLastNotificationResponse();
    const url = request.content.data?.url;
    if (typeof url === 'string') open(url);
  };
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  handle(Notifications.getLastNotificationResponse());
  return () => sub.remove();
}
