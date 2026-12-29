import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable } from 'react-native';

import { TERMS_VERSION } from '@/data/terms';
import { tr } from '@/i18n';
import { syncBackup } from '@/lib/backup-sync';
import { syncWorkouts } from '@/lib/sync';
import { hasAccepted, syncTerms } from '@/lib/terms';
import { acceptTerms, useStore } from '@/store/store';

import { Info } from './blocks';
import { Button, Loading, Txt } from './kit';
import { PrivacyLink } from './privacy';

export const TermsLink = () => (
  <Pressable accessibilityRole="link" hitSlop={12} onPress={() => router.push('/terms')}>
    <Txt v="small" c="accent">{tr('Lire les conditions d’utilisation')}</Txt>
  </Pressable>
);

/** La communauté s'ouvre une fois les conditions acceptées, aussi pour les comptes créés avant elles. */
export function WithTerms({ me, children }: { me: string; children: () => ReactNode }) {
  const accepted = useStore((s) => hasAccepted(s, me));
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    // Déjà acceptées sur un autre téléphone ? Hors ligne, la question est posée.
    let open = true;
    if (!accepted) void syncWorkouts().then(syncTerms).catch(() => {}).finally(() => { if (open) setChecked(true); });
    return () => { open = false; };
  }, [accepted, me]);
  if (accepted) return <>{children()}</>;
  if (!checked) return <Loading />;
  return (
    <Info
      icon="flag" title={tr('Avant de rejoindre la communauté')}
      text={tr('Ces règles protègent tout le monde : respect, pas de contenu choquant, pas de conseils dangereux. En les acceptant, ton compte sauvegarde aussi tes programmes, tes objectifs et tes jetons.')}>
      <TermsLink />
      <PrivacyLink />
      <Button
        label={tr('J’accepte les conditions')}
        onPress={() => {
          acceptTerms(TERMS_VERSION, me);
          void syncTerms().then(syncBackup).catch(() => {}); // Hors ligne : l'envoi reprend à la prochaine ouverture.
        }}
      />
    </Info>
  );
}
