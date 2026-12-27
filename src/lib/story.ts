import { Linking, Platform } from 'react-native';

export type StoryApp = 'instagram' | 'facebook';

/** Identifiant public de l'app Meta. Instagram et Facebook refusent une story qui arrive sans lui. */
const APP_ID = process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;

const APPS: Record<StoryApp, { url: string; android: string }> = {
  instagram: { url: 'instagram-stories://share', android: 'com.instagram.android' },
  facebook: { url: 'facebook-stories://share', android: 'com.facebook.katana' },
};

// Chargé à la demande : le module natif n'existe pas dans Expo Go, et l'app doit quand même s'ouvrir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const kit = async () => (require('react-native-share') as typeof import('react-native-share')).default;

async function installed(app: StoryApp) {
  try {
    const share = await kit();
    return Platform.OS === 'android'
      ? (await share.isPackageInstalled(APPS[app].android)).isInstalled
      : await Linking.canOpenURL(APPS[app].url);
  } catch {
    return false;
  }
}

/** Applications où une story peut s'ouvrir directement sur ce téléphone. */
export async function storyApps(): Promise<StoryApp[]> {
  if (!APP_ID) return [];
  const all = Object.keys(APPS) as StoryApp[];
  const ok = await Promise.all(all.map(installed));
  return all.filter((_, i) => ok[i]);
}

/** Ouvre l'éditeur de story avec l'image posée au centre d'un fond émeraude. Rien n'est publié sans la personne. */
export async function openStory(app: StoryApp, image: string) {
  if (!APP_ID) throw new Error('Identifiant Meta absent');
  const share = await kit();
  await share.shareSingle({
    social: app === 'instagram' ? share.Social.INSTAGRAM_STORIES : share.Social.FACEBOOK_STORIES,
    appId: APP_ID,
    stickerImage: image,
    backgroundTopColor: '#087546',
    backgroundBottomColor: '#04502F',
    useInternalStorage: true,
  } as Parameters<typeof share.shareSingle>[0]);
}
