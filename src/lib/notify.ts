import { createURL } from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { localized, tr } from '@/i18n';
import restTimer from '@/modules/rest-timer';

import type { Planned } from './reminders';

const REST = 'repos';
/** Android fige les réglages d'un canal à sa création : pour les changer, il faut un nouvel identifiant. */
const REST_CHANNEL = 'fin-repos-son';
const COUNTDOWN_CHANNEL = 'repos-en-cours';
const OLD_CHANNELS = ['repos', 'fin-repos'];
/** Copié dans les applications natives par `expo-notifications` (`app.json`). Android refuse les tirets dans ce nom. */
const REST_SOUND = 'fin_repos.wav';
const supported = Platform.OS !== 'web';

/** Un canal Android par sujet : la personne peut aussi les couper un par un dans son téléphone. */
const CHANNELS = localized({
  [REST_CHANNEL]: 'Fin du repos',
  [COUNTDOWN_CHANNEL]: 'Repos en cours',
  rappel: "Rappels d'entraînement",
  complement: 'Rappels de compléments',
  matin: 'Bilan du matin',
  soiree: 'Ma soirée',
  semaine: 'Bilan de la semaine',
  amis: 'Inviter un ami',
});
export type Topic = Exclude<keyof typeof CHANNELS, typeof REST_CHANNEL | typeof COUNTDOWN_CHANNEL>;

if (supported) {
  Notifications.setNotificationHandler({
    // Application ouverte : l'écran de séance signale déjà la fin du repos.
    handleNotification: async (n) => {
      const show = n.request.identifier !== REST;
      return { shouldPlaySound: show, shouldSetBadge: false, shouldShowBanner: show, shouldShowList: show };
    },
  });
}

const channelSettings = (id: string) => {
  const { HIGH, DEFAULT, LOW } = Notifications.AndroidImportance;
  if (id === REST_CHANNEL) return { importance: HIGH, enableVibrate: true, vibrationPattern: [0, 400, 200, 400], sound: REST_SOUND };
  return { importance: id === COUNTDOWN_CHANNEL ? LOW : DEFAULT }; // Le compte à rebours s'affiche sans bruit.
};

async function createChannels() {
  for (const [id, name] of Object.entries(CHANNELS)) await Notifications.setNotificationChannelAsync(id, { name, ...channelSettings(id) });
  for (const id of OLD_CHANNELS) await Notifications.deleteNotificationChannelAsync(id);
}

export async function askPermission(): Promise<boolean> {
  if (!supported) return false;
  if (Platform.OS === 'android') await createChannels(); // Android n'affiche la demande qu'une fois un canal créé.
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  return current.canAskAgain ? (await Notifications.requestPermissionsAsync()).granted : false;
}

/** Vrai si le téléphone laisse passer les notifications d'Amigains. */
export const isAllowed = async () => supported && (await Notifications.getPermissionsAsync()).granted;
export const openPhoneSettings = () => void Linking.openSettings().catch(() => {});

async function schedule({ id, at, title, body, url }: Planned, channelId: string, sound: string | true = true) {
  await Notifications.scheduleNotificationAsync({
    identifier: id,
    content: { title, body, sound, ...(url ? { data: { url } } : null) },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId },
  });
}

const failed = (e: unknown) => console.warn('Notification impossible', e);

let restTurn = 0;

/**
 * Prévient à la fin du repos même téléphone verrouillé. `null` annule. `url` : l'écran à rouvrir.
 * Sur Android, `modules/rest-timer` affiche aussi le compte à rebours et sonne à l'heure, dès que l'app quitte l'écran.
 */
export function syncRestAlert(endsAt: number | null, url = '/session') {
  if (!supported) return;
  const turn = ++restTurn;
  restTimer?.set(null);
  void (async () => {
    await Notifications.cancelScheduledNotificationAsync(REST);
    if (!endsAt || endsAt <= Date.now() || !(await isAllowed())) return;
    const end = { title: tr('Repos terminé'), body: tr('C\'est reparti pour la série suivante.') };
    if (restTimer) await createChannels(); // Un service Android plante si son canal n'existe pas.
    if (turn !== restTurn) return; // Repos passé ou décalé entre-temps.
    if (restTimer)
      restTimer.set({
        endsAt, url: createURL(url), channelId: COUNTDOWN_CHANNEL, endChannelId: REST_CHANNEL,
        title: tr('Repos en cours'), body: tr('Touche pour revenir à ta séance.'), endTitle: end.title, endBody: end.body,
      });
    else await schedule({ id: REST, at: endsAt, ...end, url }, REST_CHANNEL, REST_SOUND);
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
