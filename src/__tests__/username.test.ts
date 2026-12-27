import { cleanUsername, errorText, hasDefaultName } from '@/lib/community';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const named = (username: string) => ({ id: 'a', username, display_name: 'A' });

test('reconnaît le nom donné à la création du compte', () => {
  expect(hasDefaultName(named('athlete_0a1b2c3d4e5f'))).toBe(true);
  expect(hasDefaultName(named('athlete_lyon'))).toBe(false);
  expect(hasDefaultName(named('zoe_martin'))).toBe(false);
});

test('met le nom saisi au format accepté', () => {
  expect(cleanUsername(' @Zoé Martin ')).toBe('zoe_martin');
  expect(cleanUsername('jean-luc.75')).toBe('jean_luc_75');
  expect(cleanUsername('  ')).toBe('');
});

test('dit clairement qu’un nom d’utilisateur est pris', () => {
  const taken = { code: '23505', message: 'duplicate key value violates unique constraint "profiles_username_key"' };
  expect(errorText(taken)).toContain('nom d’utilisateur est déjà pris');
});
