import type { User } from '@supabase/supabase-js';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { getState, setPortrait } from '@/store/store';

import { newId } from './id';
import { dropPhoto, keepPhoto } from './photo-files';

const NETWORKS: Record<string, string> = { facebook: 'Facebook', google: 'Google', x: 'X', twitter: 'X', linkedin_oidc: 'LinkedIn' };
export type LinkedPhoto = { network: string; urls: string[] };

/** Google et X donnent d'abord une petite image : la même adresse existe en plus grand. */
function larger(url: string) {
  if (/googleusercontent\.com/.test(url)) return url.replace(/=s\d+-c$/, '=s400-c');
  if (/twimg\.com/.test(url)) return url.replace(/_normal(\.\w+)$/, '_400x400$1');
  return url;
}

/** Photos des réseaux reliés au compte. Apple n'en donne pas, et Instagram ne permet pas la connexion. */
export function linkedPhotos(user: Pick<User, 'identities'> | undefined): LinkedPhoto[] {
  return (user?.identities ?? []).flatMap((i) => {
    const network = NETWORKS[i.provider];
    const url: unknown = i.identity_data?.avatar_url ?? i.identity_data?.picture;
    return network && typeof url === 'string' && url.startsWith('https://') ? [{ network, urls: [...new Set([larger(url), url])] }] : [];
  });
}

const SIDE = 512;
/** Recadre au carré et réenregistre l'image : le lieu et la date de prise de vue n'y sont plus. */
async function square(uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(image.width, image.height);
  const context = ImageManipulator.manipulate(image).crop({
    originX: Math.floor((image.width - side) / 2), originY: Math.floor((image.height - side) / 2), width: side, height: side,
  });
  if (side > SIDE) context.resize({ width: SIDE, height: SIDE });
  return (await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.8 })).uri;
}

/** Garde la première image lisible comme photo de profil. L'ancienne est effacée du téléphone. */
export async function choosePortrait(uris: string[]) {
  let ready: string | null = null;
  let failure: unknown;
  for (const uri of uris) {
    try {
      ready = await square(uri);
      break;
    } catch (e) {
      failure = e;
    }
  }
  if (!ready) throw failure;
  const file = await keepPhoto(newId(), ready);
  const old = getState().portrait?.file;
  setPortrait(file);
  if (old) dropPhoto(old);
}

export function removePortrait() {
  const old = getState().portrait?.file;
  setPortrait(null);
  if (old) dropPhoto(old);
}
