/** Lecture des réponses des deux magasins, sans dépendance pour être testable avec Jest. */
export const APP_ID = 'com.dubdubtoinou.amigains';

export const appStoreLookup = (id: string) => `https://itunes.apple.com/lookup?bundleId=${id}&country=fr`;
export const playPage = (id: string) => `https://play.google.com/store/apps/details?id=${id}`;

/** Adresse de la fiche App Store, ou null si l'application n'est pas publiée. */
export function readAppStore(body: unknown): string | null {
  const results = (body as { results?: { trackViewUrl?: unknown }[] } | null)?.results;
  if (!Array.isArray(results)) throw new Error('réponse App Store illisible');
  const url = results[0]?.trackViewUrl;
  return typeof url === 'string' && url.startsWith('https://apps.apple.com/') ? url.split('?')[0] : null;
}

/** Google Play n'a pas d'API publique : la page répond 200 si l'application est publiée, 404 sinon. */
export function readPlay(status: number, id: string): string | null {
  if (status === 200) return playPage(id);
  if (status === 404) return null;
  throw new Error(`réponse Google Play ${status}`);
}
