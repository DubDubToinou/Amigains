import * as Sharing from 'expo-sharing';
import type { ComponentRef, RefObject } from 'react';
import { Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { notice } from '@/ui/dialogs';

import { openStory, type StoryApp } from './story';

export type ViewRef = RefObject<ComponentRef<typeof View> | null>;

/** Photographie une vue : l'image obtenue est neuve, sans lieu ni date de prise de vue cachés dans le fichier. */
export const capture = (view: ViewRef) =>
  captureRef(view, { format: 'jpg', quality: 0.9, result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile' });

/** Ouvre la story d'Instagram ou de Facebook avec l'image d'une vue. Le PNG garde les coins arrondis transparents. */
export async function shareStory(app: StoryApp, view: ViewRef) {
  try {
    await openStory(app, await captureRef(view, { format: 'png', result: 'tmpfile' }));
  } catch {
    notice('Story impossible', 'L’application ne s’est pas ouverte. Passe par le menu de partage juste en dessous.');
  }
}

/** Ouvre le menu de partage du téléphone avec l'image d'une vue. */
export async function shareView(view: ViewRef) {
  try {
    if (!(await Sharing.isAvailableAsync())) return notice('Partage impossible', 'Cet appareil ne permet pas de partager une image.');
    await Sharing.shareAsync(await capture(view), { mimeType: 'image/jpeg', dialogTitle: 'Partager' });
  } catch {
    notice('Partage impossible', 'L’image n’a pas pu être préparée. Réessaie.');
  }
}
