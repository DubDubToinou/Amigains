import { setLanguage } from '@/i18n';
import { errorText } from '@/lib/community';
import { claimInvites, cleanCode, inviteMessage, showCode } from '@/lib/invite';
import { getState } from '@/store/store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const mockRpc = jest.fn();
jest.mock('@/lib/auth', () => ({ getAuth: () => ({ session: { user: { id: 'moi' } } }) }));
jest.mock('@/lib/supabase', () => ({ supabase: null, db: () => ({ rpc: mockRpc }) }));

test('les jetons d’une invitation arrivent une seule fois, après la première séance', async () => {
  const person = (id: string, invited_me: boolean, earned: boolean) => ({ id, username: id, display_name: id, invited_me, earned });
  mockRpc.mockResolvedValue({ data: [person('hote', true, true), person('a', false, true), person('b', false, false)], error: null });
  await claimInvites();
  await claimInvites();
  expect(getState().bonuses.map((b) => [b.id, b.coins])).toEqual([['invitation-recue', 50], ['invitation:a', 100]]);
});

test('un code saisi à la main ou collé retrouve sa forme', () => {
  expect(cleanCode(' abcd-efgh ')).toBe('ABCDEFGH');
  expect(cleanCode('abcd efgh jk')).toBe('ABCDEFGH');
  expect(cleanCode(showCode('ABCDEFGH'))).toBe('ABCDEFGH');
  expect(showCode('ABC')).toBe('ABC');
});

test('le message contient le code, et le lien seulement s’il existe', () => {
  const url = 'https://exemple.fr/app';
  expect(inviteMessage('ABCDEFGH', url)).toContain(url);
  expect(inviteMessage('ABCDEFGH', url)).toContain('ABCD-EFGH');
  expect(inviteMessage('ABCDEFGH', '')).not.toMatch(/Télécharge|undefined/);
});

test('les refus d’un code sont expliqués', () => {
  setLanguage('fr');
  expect(errorText({ code: 'P0001', message: 'code_inconnu' })).toMatch(/n’existe pas/);
  expect(errorText({ code: 'P0001', message: 'code_personnel' })).toMatch(/ton propre code/);
});
