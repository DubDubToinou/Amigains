import { useEffect, useState } from 'react';
import { Pressable } from 'react-native';

import { tr } from '@/i18n';
import {
  MIN_PASSWORD, resendSignUpCode, savePassword, sendResetCode, signInByEmail, signUpByEmail, verifyEmailCode,
} from '@/lib/auth';

import { notice } from './dialogs';
import { Button, Field, Segmented, Txt } from './kit';

/**
 * `confirm` et `reset` attendent le code reçu par e-mail. `password` ne sert que si le code a été accepté sans que le
 * mot de passe ait pu être enregistré : le code, lui, ne marche plus.
 */
export type EmailStep = 'start' | 'forgot' | 'confirm' | 'reset' | 'password';

/** Supabase refuse un deuxième e-mail à la même adresse pendant une minute. */
const RESEND_AFTER = 60_000;

function PasswordField({ label, fresh, value, onChange }: { label: string; fresh: boolean; value: string; onChange: (v: string) => void }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <Field
        label={label} value={value} onChangeText={onChange} secureTextEntry={!shown} autoCapitalize="none" autoCorrect={false}
        autoComplete={fresh ? 'new-password' : 'current-password'} textContentType={fresh ? 'newPassword' : 'password'}
        hint={fresh ? tr('{0} caractères au moins.', MIN_PASSWORD) : undefined}
      />
      <Pressable accessibilityRole="button" onPress={() => setShown(!shown)} hitSlop={10} style={{ alignSelf: 'flex-start' }}>
        <Txt v="small" c="muted">{shown ? tr('Masquer le mot de passe') : tr('Afficher le mot de passe')}</Txt>
      </Pressable>
    </>
  );
}

/** `run` montre l'erreur et ferme l'écran quand la tâche renvoie `true`. `mayJoin` : l'âge minimum et les conditions sont cochés. */
export function EmailSignIn({ step, onStep, busy, run, mayJoin }: {
  step: EmailStep; onStep: (s: EmailStep) => void; busy: string | null; mayJoin: boolean;
  run: (what: string, job: () => Promise<boolean>) => Promise<void>;
}) {
  const [mode, setMode] = useState<'join' | 'enter'>('join');
  const [typed, setTyped] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [sends, setSends] = useState(0);
  const [wait, setWait] = useState(0);
  // À l'heure et non au nombre de tours : le minuteur s'arrête pendant que la personne lit ses e-mails.
  useEffect(() => {
    if (!sends) return;
    const end = Date.now() + RESEND_AFTER;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setWait(left);
      if (!left) clearInterval(timer);
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [sends]);

  const email = typed.trim();
  const emailOk = /^\S+@\S+\.\S+$/.test(email);
  const longEnough = password.length >= MIN_PASSWORD;

  const sent = (next: 'confirm' | 'reset') => {
    setCode('');
    setSends((n) => n + 1);
    onStep(next);
    return false;
  };
  const save = async () => {
    await savePassword(password);
    return true;
  };

  const emailField = (
    <Field
      label={tr('Adresse e-mail')} value={typed} onChangeText={setTyped} autoCapitalize="none" autoCorrect={false}
      autoComplete="email" keyboardType="email-address" placeholder="nom@exemple.fr"
    />
  );

  if (step === 'start') {
    const join = mode === 'join';
    return (
      <>
        <Segmented
          options={[{ value: 'join', label: tr('Créer un compte') }, { value: 'enter', label: tr('Se connecter') }]}
          value={mode} onChange={setMode}
        />
        {emailField}
        <PasswordField key={mode} label={tr('Mot de passe')} fresh={join} value={password} onChange={setPassword} />
        {join ? (
          <>
            {mayJoin ? null : <Txt v="small" c="muted">{tr('Pour créer un compte, coche d’abord ton âge et les conditions en haut de l’écran.')}</Txt>}
            <Button
              label={tr('Créer mon compte')} busy={busy === 'join'} disabled={!!busy || !mayJoin || !emailOk || !longEnough}
              onPress={() => run('join', async () => {
                const result = await signUpByEmail(email, password);
                if (result === 'code') return sent('confirm');
                if (result === 'done') return true;
                setMode('enter');
                notice(
                  tr('Cette adresse a déjà un compte'),
                  tr('Connecte-toi avec ton mot de passe. Si tu utilisais Google ou un autre réseau, prends son bouton, ou choisis « Mot de passe oublié » pour en créer un.'),
                );
                return false;
              })}
            />
          </>
        ) : (
          <>
            <Button
              label={tr('Se connecter')} busy={busy === 'enter'} disabled={!!busy || !emailOk || !password}
              onPress={() => run('enter', async () => ((await signInByEmail(email, password)) === 'code' ? sent('confirm') : true))}
            />
            <Button kind="plain" label={tr('Mot de passe oublié')} disabled={!!busy} onPress={() => { setPassword(''); onStep('forgot'); }} />
          </>
        )}
      </>
    );
  }

  if (step === 'forgot')
    return (
      <>
        <Txt v="title">{tr('Mot de passe oublié')}</Txt>
        <Txt c="muted">{tr('Saisis l’adresse de ton compte. Nous t’envoyons un code pour choisir un nouveau mot de passe.')}</Txt>
        {emailField}
        <Button
          label={tr('Recevoir un code')} busy={busy === 'forgot'} disabled={!!busy || !emailOk}
          onPress={() => run('forgot', () => sendResetCode(email).then(() => sent('reset')))}
        />
        <Button kind="plain" label={tr('Revenir à la connexion')} disabled={!!busy} onPress={() => onStep('start')} />
      </>
    );

  if (step === 'password')
    return (
      <>
        <Txt v="title">{tr('Choisis ton mot de passe')}</Txt>
        <Txt c="muted">{tr('Ton adresse est confirmée et tu es connecté. Il reste à enregistrer ton mot de passe.')}</Txt>
        <PasswordField label={tr('Nouveau mot de passe')} fresh value={password} onChange={setPassword} />
        <Button
          label={tr('Enregistrer le mot de passe')} busy={busy === 'password'} disabled={!!busy || !longEnough}
          onPress={() => run('password', save)}
        />
      </>
    );

  const reset = step === 'reset';
  return (
    <>
      <Txt v="title">{reset ? tr('Choisis ton mot de passe') : tr('Confirme ton adresse')}</Txt>
      <Txt c="muted">
        {reset
          ? tr('Si {0} a un compte, un code vient de partir. Regarde aussi dans les indésirables.', email)
          : tr('Nous avons envoyé un code à {0}. Il peut mettre quelques minutes à arriver : regarde aussi dans les indésirables.', email)}
      </Txt>
      <Field
        label={tr('Code reçu par e-mail')} value={code} onChangeText={setCode} keyboardType="number-pad"
        autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={10}
      />
      {reset ? <PasswordField label={tr('Nouveau mot de passe')} fresh value={password} onChange={setPassword} /> : null}
      <Button
        label={reset ? tr('Enregistrer le mot de passe') : tr('Valider le code')} busy={busy === 'code'}
        disabled={!!busy || code.trim().length < 6 || (reset && !longEnough)}
        onPress={() => run('code', async () => {
          await verifyEmailCode(email, code.trim(), reset ? 'reset' : 'signup');
          onStep('password');
          return save();
        })}
      />
      <Button
        kind="plain" label={wait ? tr('Renvoyer le code dans {0} s', wait) : tr('Renvoyer le code')} busy={busy === 'again'}
        disabled={!!busy || wait > 0}
        onPress={() => run('again', () => (reset ? sendResetCode(email) : resendSignUpCode(email)).then(() => sent(step)))}
      />
      <Button kind="plain" label={tr('Changer d’adresse')} disabled={!!busy} onPress={() => onStep(reset ? 'forgot' : 'start')} />
    </>
  );
}
