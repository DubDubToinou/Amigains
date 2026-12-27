import { errorText } from '@/lib/community';
import { cleanCode, inviteMessage, showCode } from '@/lib/invite';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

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
  expect(errorText({ code: 'P0001', message: 'code_inconnu' })).toMatch(/n’existe pas/);
  expect(errorText({ code: 'P0001', message: 'code_personnel' })).toMatch(/ton propre code/);
});
