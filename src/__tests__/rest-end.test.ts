import { AppState } from 'react-native';

jest.mock('expo-audio', () => ({}));
jest.mock('@/store/store', () => ({}));

const listen = jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
const { wasAway } = jest.requireActual<typeof import('@/ui/rest-end')>('@/ui/rest-end');

test('le son ne repart pas au retour si la notification a déjà sonné', () => {
  const change = listen.mock.calls[0][1] as (s: string) => void;
  const at = (ms: number, s: string) => { jest.spyOn(Date, 'now').mockReturnValue(ms); change(s); };
  expect(wasAway(1000)).toBe(false);
  at(2000, 'inactive'); // Centre de contrôle : l'application reste à l'écran.
  at(3000, 'active');
  expect(wasAway(2500)).toBe(false);
  at(4000, 'background');
  expect(wasAway(5000)).toBe(true); // Encore dehors.
  at(6000, 'inactive');
  at(6100, 'active');
  expect([3500, 5000, 6050].map(wasAway)).toEqual([false, true, false]);
});
