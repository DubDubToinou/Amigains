import { router } from 'expo-router';

import { getState } from '@/store/store';

import { confirm } from './dialogs';

/** Lance une séance, après confirmation si une autre est déjà en cours. */
export async function begin(start: () => void) {
  if (getState().active) {
    const replace = await confirm(
      'Une séance est déjà en cours', 'Si tu en commences une nouvelle, la séance en cours est perdue.', 'La remplacer',
    );
    if (!replace) return router.push('/session');
  }
  start();
  router.push('/session');
}
