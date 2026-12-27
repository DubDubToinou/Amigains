import { Linking } from 'react-native';

const mockShareSingle = jest.fn();
jest.mock('react-native-share', () => ({
  __esModule: true,
  default: { Social: { INSTAGRAM_STORIES: 'instagramstories', FACEBOOK_STORIES: 'facebookstories' }, shareSingle: (o: unknown) => mockShareSingle(o) },
}));

function load(id?: string) {
  if (id) process.env.EXPO_PUBLIC_FACEBOOK_APP_ID = id;
  else delete process.env.EXPO_PUBLIC_FACEBOOK_APP_ID;
  let mod!: typeof import('@/lib/story');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  jest.isolateModules(() => { mod = require('@/lib/story'); });
  return mod;
}

beforeEach(() => mockShareSingle.mockReset());
afterEach(() => jest.restoreAllMocks());

test('sans identifiant Meta, aucune story n’est proposée', async () => {
  const story = load();
  expect(await story.storyApps()).toEqual([]);
  await expect(story.openStory('instagram', 'file:///a.png')).rejects.toThrow();
  expect(mockShareSingle).not.toHaveBeenCalled();
});

test('seules les applications installées sont proposées', async () => {
  jest.spyOn(Linking, 'canOpenURL').mockImplementation(async (url) => url.startsWith('instagram-stories'));
  expect(await load('123').storyApps()).toEqual(['instagram']);
});

test('la story reçoit l’image, l’identifiant et le bon réseau', async () => {
  await load('123').openStory('facebook', 'file:///a.png');
  expect(mockShareSingle).toHaveBeenCalledWith(expect.objectContaining({ social: 'facebookstories', appId: '123', stickerImage: 'file:///a.png' }));
});
