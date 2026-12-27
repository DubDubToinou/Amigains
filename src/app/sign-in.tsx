import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { sendEmailCode, signInWith, verifyEmailCode, type Provider } from '@/lib/auth';
import { errorText } from '@/lib/community';
import { supabase } from '@/lib/supabase';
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
  const [oldEnough, setOldEnough] = useState(false);

  if (!supabase)
    return (
      <Page>
        <Empty
          title="Les comptes ne sont pas encore activés"
          text="Le serveur de l’application n’est pas configuré. Tes séances, tes objectifs et tes récompenses fonctionnent sans compte et restent sur ce téléphone."
        />
      </Page>
    );

  const run = async (what: string, job: () => Promise<boolean>) => {
    setBusy(what);
    try {
      if (await job()) router.back();
    } catch (e) {
      notice('Connexion impossible', errorText(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Page>
      <Txt v="title">Rejoins tes amis</Txt>
      <Txt c="muted">
        Un compte sert à la communauté et sauvegarde tes séances en ligne. Leur détail reste privé. Tes amis voient ton XP
        et ton nombre de séances de la semaine, du mois et de l’année.
      </Txt>
      <Card>
        <Toggle
          icon="shield" title={`J’ai ${MIN_AGE} ans ou plus`} text="Nécessaire pour avoir un compte. Sans compte, l’app fonctionne aussi."
          on={oldEnough} onChange={setOldEnough}
        />
        <PrivacyLink />
      </Card>
      <View style={{ gap: 10 }}>
        {PROVIDERS.map((p) => (
          <Pressable
            key={p.id} accessibilityRole="button" disabled={!!busy || !oldEnough} onPress={() => run(p.id, () => signInWith(p.id))}
            style={({ pressed }) => ({
              minHeight: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: p.bg,
              borderWidth: 1, borderColor: 'rgba(128,128,128,0.5)', opacity: pressed || !oldEnough || (busy && busy !== p.id) ? 0.6 : 1,
            })}>
            <Txt v="strong" style={{ color: p.fg }}>{busy === p.id ? 'Connexion…' : `Continuer avec ${p.label}`}</Txt>
          </Pressable>
        ))}
      </View>
      <Txt v="heading">Ou par e-mail</Txt>
      <Field
        label="Adresse e-mail" value={email} onChangeText={setEmail} editable={!sent} autoCapitalize="none"
        autoComplete="email" keyboardType="email-address" placeholder="nom@exemple.fr"
      />
      {sent ? (
        <>
          <Field
            label="Code reçu par e-mail" value={code} onChangeText={setCode} keyboardType="number-pad"
            autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10}
          />
          <Button
            label="Valider le code" busy={busy === 'code'} disabled={!oldEnough || code.trim().length < 6}
            onPress={() => run('code', () => verifyEmailCode(email.trim(), code.trim()).then(() => true))}
          />
          <Button kind="plain" label="Changer d’adresse" onPress={() => { setSent(false); setCode(''); }} />
        </>
      ) : (
        <Button
          kind="plain" label="Recevoir un code" busy={busy === 'email'} disabled={!oldEnough || !/^\S+@\S+\.\S+$/.test(email.trim())}
          onPress={() => run('email', () => sendEmailCode(email.trim()).then(() => { setSent(true); return false; }))}
        />
      )}
    </Page>
  );
}
