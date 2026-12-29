import { AVATAR, DEFAULT_LOOK, OUTFITS, SLOTS, type Look } from '@/data/avatar';
import { available, itemsOf, levelItems, owns, purchaseId, readLook, reservedIn, shuffle, totalOf, unpaid } from '@/lib/avatar';
import { linkedPhotos } from '@/lib/portrait';
import * as store from '@/store/store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeAll(store.loadStore);
beforeEach(() => store.eraseAll());

const vip: Look = { ...DEFAULT_LOOK, hair: 'crete', head: 'couronne' };

test('l’avatar de départ est gratuit et chaque emplacement a plusieurs choix gratuits', () => {
  expect(unpaid(DEFAULT_LOOK, [])).toEqual([]);
  for (const s of SLOTS) {
    const ids = itemsOf(s).map((x) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(DEFAULT_LOOK[s]);
  }
  for (const s of ['hair', 'beard', 'hairColor', 'top', 'bottom'] as const)
    expect(itemsOf(s).filter((x) => !x.price).length).toBeGreaterThanOrEqual(3);
  // Personne ne paie pour se ressembler.
  for (const s of ['shape', 'build', 'skin', 'eyes'] as const) expect(itemsOf(s).every((x) => !x.price)).toBe(true);
});

test('un avatar reçu en ligne est vérifié avant usage', () => {
  expect(readLook(null)).toBeNull();
  expect(readLook([1])).toBeNull();
  expect(readLook({ hair: 'afro', beard: 'inconnue', skin: 4, intrus: 'x' })).toEqual({ ...DEFAULT_LOOK, hair: 'afro' });
});

test('on paie une seule fois ce qu’on porte', () => {
  const pay = unpaid(vip, []);
  expect(pay.map((x) => x.item.id)).toEqual(['crete', 'couronne']);
  expect(totalOf(pay)).toBe(1180);
  store.saveLook(vip, pay);
  const { look, purchases } = store.getState();
  expect(look).toEqual(vip);
  expect(purchases.reduce((n, x) => n + x.price, 0)).toBe(1180);
  expect(unpaid(vip, purchases)).toEqual([]);
  expect(owns(purchases, 'hair', AVATAR.hair.find((x) => x.id === 'afro')!)).toBe(false);
});

test('une couleur achetée sert pour tous les vêtements et ne se paie qu’une fois', () => {
  const both: Look = { ...DEFAULT_LOOK, topColor: 'or', shoesColor: 'or', headColor: 'or' };
  const pay = unpaid(both, []);
  expect(totalOf(pay)).toBe(300);
  store.saveLook(both, pay);
  expect(unpaid({ ...both, bottomColor: 'or' }, store.getState().purchases)).toEqual([]);
});

test('le hasard ne propose que ce qui est possédé et garde le corps', () => {
  const mine = [{ id: '1', item: purchaseId('hair', 'crete'), price: 180, at: 0 }];
  const next = shuffle({ ...DEFAULT_LOOK, build: 'fit', skin: 's6' }, mine, 1, true, () => 0.999);
  expect(unpaid(next, mine)).toEqual([]);
  expect(next).toMatchObject({ build: 'fit', skin: 's6', hair: 'crete' });
});

test('avatar retrouvé sur le compte : ce qu’il porte reste acquis, sans jeton dépensé', () => {
  store.restoreFace({ kind: 'avatar', look: vip, photo: null, is_public: false });
  const s = store.getState();
  expect(s).toMatchObject({ look: vip, avatarOn: true, lookPublic: false, faceDirty: false });
  expect(unpaid(vip, s.purchases)).toEqual([]);
  expect(s.purchases.every((x) => x.price === 0)).toBe(true);
});

test('une photo remplace l’avatar sans l’effacer, et reste d’abord entre amis', () => {
  store.saveLook(DEFAULT_LOOK, []);
  expect(store.shownKind(store.getState())).toBe('avatar');
  store.setPortrait('a.jpg');
  expect(store.shownKind(store.getState())).toBe('photo');
  expect(store.getState()).toMatchObject({ look: DEFAULT_LOOK, portraitPublic: false, lookPublic: true, faceDirty: true });
  store.setFacePublic(true);
  expect(store.getState()).toMatchObject({ portraitPublic: true, lookPublic: true });
  store.setPortrait(null);
  expect(store.shownKind(store.getState())).toBeNull();
  store.setAvatarOn(true);
  expect(store.shownKind(store.getState())).toBe('avatar');
});

test('un changement pendant l’envoi n’est pas oublié', () => {
  store.setPortrait('a.jpg');
  store.portraitSent('a.jpg', 'moi/a.jpg');
  const sent = store.getState();
  store.setPortrait('b.jpg');
  store.portraitSent('a.jpg', 'moi/a.jpg');
  store.markFaceSent(sent);
  expect(store.getState()).toMatchObject({ portrait: { file: 'b.jpg', path: null }, faceDirty: true });
  store.portraitSent('b.jpg', 'moi/b.jpg');
  store.markFaceSent(store.getState());
  expect(store.getState().faceDirty).toBe(false);
});

test('un autre compte ne reprend ni l’avatar ni la photo du précédent', () => {
  store.saveLook(DEFAULT_LOOK, []);
  store.setPortrait('a.jpg');
  store.attachAccount('a');
  expect(store.getState()).toMatchObject({ look: DEFAULT_LOOK, portrait: { file: 'a.jpg' }, faceDirty: true });
  store.attachAccount('b');
  expect(store.getState()).toMatchObject({ look: null, portrait: null, avatarOn: true, portraitPublic: false, faceDirty: false });
});

test('photos des réseaux reliés', () => {
  const id = (provider: string, identity_data: object) => ({ provider, identity_data, id: '', user_id: '', identity_id: '' });
  expect(linkedPhotos(undefined)).toEqual([]);
  expect(linkedPhotos({ identities: [
    id('facebook', { avatar_url: 'https://platform-lookaside.fbsbx.com/x' }),
    id('google', { picture: 'https://lh3.googleusercontent.com/a/b=s96-c' }),
    id('apple', {}), id('email', { email: 'x' }), id('x', { avatar_url: 'http://pas-sur' }),
  ] })).toEqual([
    { network: 'Facebook', urls: ['https://platform-lookaside.fbsbx.com/x'] },
    { network: 'Google', urls: ['https://lh3.googleusercontent.com/a/b=s400-c', 'https://lh3.googleusercontent.com/a/b=s96-c'] },
  ]);
});

test('un article de niveau s’obtient au niveau dit, puis reste acquis', () => {
  const laurel = AVATAR.head.find((x) => x.id === 'laurier')!;
  expect(levelItems().map((x) => x.level)).toEqual([3, 5, 10, 15, 20]);
  expect(available([], 'head', laurel, 9)).toBe(false);
  expect(available([], 'head', laurel, 10)).toBe(true);
  const crowned: Look = { ...DEFAULT_LOOK, head: 'laurier' };
  const get = unpaid(crowned, []);
  expect([get.length, totalOf(get)]).toEqual([1, 0]);
  store.saveLook(crowned, get);
  expect(unpaid(crowned, store.getState().purchases)).toEqual([]);
  expect(available(store.getState().purchases, 'head', laurel, 1)).toBe(true);
});

test('les tenues Premium se portent avec Premium, sans jamais coûter de jetons ni rester acquises', () => {
  for (const o of OUTFITS) {
    const look: Look = { ...DEFAULT_LOOK, ...o.look };
    expect(readLook(look)).toEqual(look);
    expect(unpaid(look, [])).toEqual([]);
    expect(reservedIn(look, null).length).toBeGreaterThanOrEqual(6);
    // Tenue gardée quand Premium s'arrête, tant qu'on ne la quitte pas.
    expect(reservedIn(look, look)).toEqual([]);
  }
  const mask = AVATAR.head.find((x) => x.id === 'masque')!;
  expect(owns([], 'head', mask)).toBe(false);
  expect(available([], 'head', mask, 50, true)).toBe(false);
  expect(available([], 'head', mask, 1, false)).toBe(true);
  expect(reservedIn(shuffle(DEFAULT_LOOK, [], 50, true, () => 0.999), null)).toEqual([]);
});
