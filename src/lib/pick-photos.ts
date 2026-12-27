import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { tr } from '@/i18n';
import { notice } from '@/ui/dialogs';

export const MAX_PHOTOS = 4;
const SIDE = 1440;

/** Réduit et réenregistre l'image : elle s'envoie vite, et le lieu et la date de prise de vue n'y sont plus. */
async function lighten(uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const context = ImageManipulator.manipulate(image);
  if (Math.max(image.width, image.height) > SIDE) context.resize(image.width >= image.height ? { width: SIDE } : { height: SIDE });
  return (await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.78 })).uri;
}

/** Ouvre la caméra ou la galerie et renvoie au plus `room` photos prêtes à publier. */
export async function pickPhotos(camera: boolean, room: number): Promise<string[]> {
  try {
    if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
      notice(tr('Caméra non autorisée'), tr('Autorise-la pour Amigains dans les réglages du téléphone.'));
      return [];
    }
    const r = await (camera
      ? ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
      : ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: room > 1, selectionLimit: room, orderedSelection: true }));
    if (r.canceled) return [];
    const ready: string[] = [];
    // Une à la fois : quatre grandes photos ouvertes ensemble peuvent saturer la mémoire du téléphone.
    for (const a of r.assets.slice(0, room)) ready.push(await lighten(a.uri));
    return ready;
  } catch {
    notice(tr('Photo impossible'), tr('Réessaie, ou choisis une photo existante.'));
    return [];
  }
}
