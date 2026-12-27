import { tr } from '@/i18n';
import { addBonus } from '@/store/store';

import { getAuth } from './auth';
import { ok, type Person } from './community';
import { INVITE_COINS } from './economy';
import { db } from './supabase';

export const CODE_LENGTH = 8;

/** Remet un code saisi ou collé dans la forme du serveur : majuscules, sans tiret ni espace. */
export const cleanCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);

/** ABCDEFGH devient ABCD-EFGH, plus facile à lire et à dicter. */
export const showCode = (code: string) => (code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

/** Message d'invitation. Sans adresse de téléchargement, le code suffit à se retrouver. */
export const inviteMessage = (code: string, download = process.env.EXPO_PUBLIC_DOWNLOAD_URL) =>
  [
    tr('Je m’entraîne avec Amigains. Rejoins-moi, on se motive ensemble !'),
    download ? tr('Télécharge l’application : {0}', download) : null,
    tr('Puis, dans Communauté > Inviter, entre mon code : {0}', showCode(code)),
  ].filter(Boolean).join('\n');

export const fetchInvite = async (renew = false) => ok(await db().rpc('my_invite', { renew })) as string;

/** Devient ami avec la personne qui a donné ce code, et la renvoie. */
export const acceptInvite = async (code: string) =>
  (ok(await db().rpc('accept_invite', { invite: cleanCode(code) })) as Person[])[0];

/** Une invitation donnée, ou celle reçue si `invited_me`. `earned` : la première séance de l'invité est faite. */
export type Invited = Person & { invited_me: boolean; earned: boolean };

/** Jetons d'une invitation. L'identifiant du bonus empêche de le recevoir deux fois. */
export const inviteBonus = (x: Pick<Invited, 'id' | 'invited_me'>) =>
  x.invited_me ? { id: 'invitation-recue', coins: INVITE_COINS.guest } : { id: `invitation:${x.id}`, coins: INVITE_COINS.host };

/** Lit les invitations et ajoute les jetons gagnés depuis la dernière fois. */
export async function claimInvites(): Promise<Invited[]> {
  if (!getAuth().session) return [];
  const list = ok(await db().rpc('invite_rewards')) as Invited[];
  for (const x of list.filter((i) => i.earned)) {
    const { id, coins } = inviteBonus(x);
    addBonus(id, coins);
  }
  return list;
}
