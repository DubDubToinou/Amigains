import { readAppStore, readPlay } from '../../supabase/functions/magasins/stores';

describe('présence sur les magasins', () => {
  test('App Store : aucun résultat, puis une fiche', () => {
    expect(readAppStore({ resultCount: 0, results: [] })).toBeNull();
    expect(readAppStore({ results: [{ trackViewUrl: 'https://apps.apple.com/fr/app/amigains/id123?uo=4' }] })).toBe('https://apps.apple.com/fr/app/amigains/id123');
  });

  test('App Store : une réponse illisible n’est pas une absence', () => {
    for (const body of [null, {}, 'erreur']) expect(() => readAppStore(body)).toThrow();
  });

  test('Google Play : 200 publiée, 404 absente, le reste inconnu', () => {
    expect(readPlay(200, 'a.b')).toBe('https://play.google.com/store/apps/details?id=a.b');
    expect(readPlay(404, 'a.b')).toBeNull();
    for (const status of [429, 503]) expect(() => readPlay(status, 'a.b')).toThrow();
  });
});
