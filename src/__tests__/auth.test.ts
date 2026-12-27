import { signInWith } from '@/lib/auth';

const mockSignIn = jest.fn().mockResolvedValue({ data: { url: 'https://exemple.fr' }, error: null });
jest.mock('@/lib/supabase', () => ({ supabase: null, db: () => ({ auth: { signInWithOAuth: mockSignIn } }) }));
jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn().mockResolvedValue({ type: 'dismiss' }),
}));
jest.mock('expo-constants', () => {
  const real = jest.requireActual('expo-constants');
  const app = { scheme: 'amigains' };
  return { ...real, __esModule: true, default: { executionEnvironment: 'bare', expoConfig: app, expoGoConfig: null } };
});

test('l’adresse de retour est exactement celle autorisée dans Supabase', async () => {
  await signInWith('google');
  expect(mockSignIn.mock.calls[0][0].options.redirectTo).toBe('amigains://auth/callback');
});
