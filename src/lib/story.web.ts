export type StoryApp = 'instagram' | 'facebook';

/** Un navigateur ne peut pas ouvrir l'éditeur de story : le menu de partage prend le relais. */
export const storyApps = async (): Promise<StoryApp[]> => [];
export async function openStory(_app: StoryApp, _image: string): Promise<void> {
  throw new Error('Story impossible sur le web');
}
