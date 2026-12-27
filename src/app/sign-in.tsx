import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { tr } from '@/i18n';
import { sendEmailCode, signInWith, verifyEmailCode, type Provider } from '@/lib/auth';
import { errorText } from '@/lib/community';
import { enabledNetworks, supabase } from '@/lib/supabase';
import { Toggle } from '@/ui/blocks';
import { notice } from '@/ui/dialogs';
import { Button, Card, Empty, Field, Page, Txt } from '@/ui/kit';
import { PrivacyLink } from '@/ui/privacy';

/** En France, un enfant plus jeune a besoin de l'accord d'un parent (article 45 de la loi Informatique et Libertés). */
const MIN_AGE = 15;

/** Couleurs de marque imposées par chaque réseau pour son bouton. */
const PROVIDERS: { id: Provider; label: string; bg: string; fg: string }[] = [
  { id: 'apple', label: 'Apple', bg: '#000000', fg: '#FFFFFF' },
  { id: 'google', label: 'Google', bg: '#FFFFFF', fg: '#1F1F1F' },
  { id: 'facebook', label: 'Facebook', bg: '#0866FF', fg: '#FFFFFF' },
  { id: 'x', label: 'X (Twitter)', bg: '#0F1419', fg: '#FFFFFF' },
  { id: 'linkedin_oidc', label: 'LinkedIn', bg: '#0A66C2', fg: '#FFFFFF' },
];

export default function SignIn() {
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [networks, setNetworks] = useState<Record<string, boolean> | null>(null);
  useEffect(() => { void enabledNetworks().then(setNetworks); }, []);
  // Un réseau pas encore activé dans Supabase mènerait à une erreur : son bouton disparaît.
  const providers = PROVIDERS.filter((p) => !networks || networks[p.id]);
  const byEmail = networks?.email !== false;
  const [oldEnough, setOldEnough] = useState(false);

  if (!supabase)
    return (
      <Page>
        <Empty
          title={tr('Les comptes ne sont pas encore activés')}
          text={tr('Le serveur de l’application n’est pas configuré. Tes séances, tes objectifs et tes récompenses fonctionnent sans compte et restent sur ce téléphone.')}
        />
      </Page>
    );

  const run = async (what: string, job: () => Promise<boolean>) => {
    setBusy(what);
    try {
      if (await job()) router.back();
    } catch (e) {
      notice(tr('Connexion impossible'), errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page>
      <Txt v="title">{tr('Rejoins tes amis')}</Txt>
      <Txt c="muted">
        {tr('Un compte sert à la communauté et sauvegarde tes séances en ligne. Leur détail reste privé. Tes amis voient ton XP et ton nombre de séances de la semaine, du mois et de l’année.')}
      </Txt>
      <Card>
        <Toggle
          icon="shield" title={tr('J’ai {0} ans ou plus', MIN_AGE)} text={tr('Nécessaire pour avoir un compte. Sans compte, l’app fonctionne aussi.')}
          on={oldEnough} onChange={setOldEnough}
        />
        <PrivacyLink />
      </Card>
      <View style={{ gap: 10 }}>
        {providers.map((p) => (
          <Pressable
            key={p.id} accessibilityRole="button" disabled={!!busy || !oldEnough} onPress={() => run(p.id, () => signInWith(p.id))}
            style={({ pressed }) => ({
              minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: p.bg,
              borderWidth: 1, borderColor: 'rgba(128,128,128,0.5)', opacity: pressed || !oldEnough || (busy && busy !== p.id) ? 0.6 : 1,
            })}>
            <Txt v="strong" style={{ color: p.fg }}>{busy === p.id ? tr('Connexion…') : tr('Continuer avec {0}', p.label)}</Txt>
          </Pressable>
        ))}
      </View>
      {byEmail ? (
        <>
          <Txt v="heading">{providers.length ? tr('Ou par e-mail') : tr('Par e-mail')}</Txt>
          <Field
            label={tr('Adresse e-mail')} value={email} onChangeText={setEmail} editable={!sent} autoCapitalize="none"
            autoComplete="email" keyboardType="email-address" placeholder="nom@exemple.fr"
          />
        </>
      ) : null}
      {!byEmail ? null : sent ? (
        <>
          <Field
            label={tr('Code reçu par e-mail')} value={code} onChangeText={setCode} keyboardType="number-pad"
            autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10}
          />
          <Button
            label={tr('Valider le code')} busy={busy === 'code'} disabled={!oldEnough || code.trim().length < 6}
            onPress={() => run('code', () => verifyEmailCode(email.trim(), code.trim()).then(() => true))}
          />
          <Button kind="plain" label={tr('Changer d’adresse')} onPress={() => { setSent(false); setCode(''); }} />
        </>
      ) : (
        <Button
          kind="plain" label={tr('Recevoir un code')} busy={busy === 'email'} disabled={!oldEnough || !/^\S+@\S+\.\S+$/.test(email.trim())}
          onPress={() => run('email', () => sendEmailCode(email.trim()).then(() => { setSent(true); return false; }))}
        />
      )}
    </Page>
  );
}
