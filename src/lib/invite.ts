import { ok, type Person } from './community';
import { db } from './supabase';

export const CODE_LENGTH = 8;

/** Remet un code saisi ou collé dans la forme du serveur : majuscules, sans tiret ni espace. */
export const cleanCode = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);

/** ABCDEFGH devient ABCD-EFGH, plus facile à lire et à dicter. */
export const showCode = (code: string) => (code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

/** Message d'invitation. Sans adresse de téléchargement, le code suffit à se retrouver. */
export const inviteMessage = (code: string, download = process.env.EXPO_PUBLIC_DOWNLOAD_URL) =>
  [
    'Je m’entraîne avec Amigains. Rejoins-moi, on se motive ensemble !',
    download ? `Télécharge l’application : ${download}` : null,
    `Puis, dans Communauté > Inviter, entre mon code : ${showCode(code)}`,
  ].filter(Boolean).join('\n');

export const fetchInvite = async (renew = false) => ok(await db().rpc('my_invite', { renew })) as string;

/** Devient ami avec la personne qui a donné ce code, et la renvoie. */
export const acceptInvite = async (code: string) =>
  (ok(await db().rpc('accept_invite', { invite: cleanCode(code) })) as Person[])[0];
