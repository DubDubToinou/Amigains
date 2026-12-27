import { savePassword, signInByEmail, signInWith, signUpByEmail } from '@/lib/auth';

const mockSignIn = jest.fn().mockResolvedValue({ data: { url: 'https://exemple.fr' }, error: null });
const mockAuth = { signInWithOAuth: mockSignIn, signUp: jest.fn(), signInWithPassword: jest.fn(), resend: jest.fn(), updateUser: jest.fn() };
jest.mock('@/lib/supabase', () => ({ supabase: null, db: () => ({ auth: mockAuth }) }));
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

describe('par e-mail', () => {
  const refused = (code: string) => ({ data: { user: null, session: null }, error: Object.assign(new Error(code), { code }) });

  test('une adresse déjà confirmée est signalée, une nouvelle attend son code', async () => {
    mockAuth.signUp.mockResolvedValueOnce({ data: { user: { identities: [] }, session: null }, error: null });
    expect(await signUpByEmail('a@b.fr', 'motdepasse')).toBe('exists');
    mockAuth.signUp.mockResolvedValueOnce({ data: { user: { identities: [{}] }, session: null }, error: null });
    expect(await signUpByEmail('a@b.fr', 'motdepasse')).toBe('code');
  });

  test('se connecter sans avoir confirmé renvoie un code, même juste après le premier', async () => {
    mockAuth.signInWithPassword.mockResolvedValue(refused('email_not_confirmed'));
    mockAuth.resend.mockResolvedValueOnce({ error: null }).mockResolvedValueOnce(refused('over_email_send_rate_limit'));
    expect(await signInByEmail('a@b.fr', 'motdepasse')).toBe('code');
    expect(await signInByEmail('a@b.fr', 'motdepasse')).toBe('code');
    expect(mockAuth.resend).toHaveBeenCalledTimes(2);
  });

  test('enregistrer le même mot de passe n’est pas une erreur, un mot de passe faible si', async () => {
    mockAuth.updateUser.mockResolvedValueOnce(refused('same_password')).mockResolvedValueOnce(refused('weak_password'));
    await savePassword('motdepasse');
    await expect(savePassword('motdepasse')).rejects.toMatchObject({ code: 'weak_password' });
  });
});
