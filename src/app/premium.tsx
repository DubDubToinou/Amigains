import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { localized, tr } from '@/i18n';
import { dayKey, dayLabel } from '@/lib/format';
import { DEMO, stopDemo } from '@/lib/demo';
import { buttonLabel, LAUNCH_PRICE, termsOf, usePremium, type Offer, type OfferKind } from '@/lib/premium';
import { fetchOffers, purchase, restore } from '@/lib/purchases';
import { Info } from '@/ui/blocks';
import { notice } from '@/ui/dialogs';
import { Icon, type IconName } from '@/ui/icons';
import { Button, Card, Empty, GlossCard, Loading, Page, Row, Txt } from '@/ui/kit';
import { PremiumWeek } from '@/ui/premium';
import { PRIVACY_URL } from '@/ui/privacy';
import { useColors } from '@/ui/theme';

/** Contrat type d'Apple, exigé sur l'App Store. Google n'en demande pas. */
const TERMS_URL = Platform.OS === 'ios' ? 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/' : undefined;

const PERKS: { icon: IconName; title: string; text: string }[] = localized([
  { icon: 'plus', title: 'Programmes illimités', text: 'Crée tous ceux que tu veux, au lieu de deux. Et lance tous les programmes proposés.' },
  { icon: 'exercises', title: 'Le programme conseillé pour toi', text: 'Chaque matin, la bonne séance selon ton objectif et ton rythme.' },
  { icon: 'profile', title: 'Trois tenues exclusives', text: 'Super-héros, champion de force et fitness néon, pour ton avatar.' },
  { icon: 'bulb', title: 'Ce qui te réussit', text: 'Sommeil, horaires, repos : les liens avec ta force, dès 15 séances.' },
  { icon: 'pill', title: 'Compléments illimités', text: 'Un rappel pour chacun, au lieu de deux.' },
  { icon: 'moon', title: 'Récupération', text: 'Ta soirée, tes jours de repos et ta montre, réunis.' },
  { icon: 'stats', title: 'Tes stats sur un an et plus', text: 'Tes totaux, tes zones et tes exercices depuis le premier jour.' },
  { icon: 'medal', title: 'Deux jeux de disques exclusifs', text: 'Émeraude et aurore, pour ta barre de la semaine.' },
], ['title', 'text']);
const NAMES: Record<OfferKind, string> = localized({ ANNUAL: 'Un an', MONTHLY: 'Un mois' });

export default function Premium() {
  const m = usePremium();
  if (!m.onSale) return <Page><Empty title={tr('Tout est ouvert')} text={tr('Amigains Premium n’est pas encore en vente. En attendant, tu profites de tout.')} /></Page>;
  return (
    <Page>
      <GlossCard>
        <Icon name="star" size={40} color="#F2C230" />
        <Txt v="title" c="onGloss">{m.access === 'premium' ? tr('Tu es Premium') : tr('Amigains Premium')}</Txt>
        <Txt c="onGlossMuted">{m.access === 'premium' ? tr('Merci, c’est toi qui fais vivre Amigains.') : tr('Comprends ce qui te fait progresser.')}</Txt>
      </GlossCard>
      {DEMO ? (
        <Info icon="shield" title={tr('Version d’essai')} text={tr('Aucun paiement : le bouton d’achat ouvre Premium sans te demander d’argent.')}>
          {m.access === 'premium' ? <Button kind="plain" label={tr('Revenir à la version gratuite')} onPress={() => void stopDemo()} /> : null}
        </Info>
      ) : null}
      <Perks />
      {m.access === 'premium' ? <Member /> : <><Offers /><PremiumWeek /></>}
    </Page>
  );
}

function Perks() {
  const c = useColors();
  return (
    <Card style={{ gap: 16 }}>
      {PERKS.map((p) => (
        <Row key={p.title} style={{ alignItems: 'flex-start' }}>
          <Icon name={p.icon} size={24} color={c.accent} />
          <View style={{ flex: 1 }}>
            <Txt v="strong">{p.title}</Txt>
            <Txt v="small" c="muted">{p.text}</Txt>
          </View>
        </Row>
      ))}
    </Card>
  );
}

function Member() {
  const { trial, until, renews, manageUrl } = usePremium();
  const end = until ? dayLabel(dayKey(until)) : null;
  return (
    <Card>
      <Txt v="heading">{!end ? tr('Premium offert') : trial ? tr('Essai gratuit en cours') : tr('Abonnement en cours')}</Txt>
      <Txt c="muted">
        {!end ? tr('Ton accès n’a pas de date de fin.') : renews ? tr('Prochain paiement : {0}', end) : tr('Arrêté. Tu gardes tout jusqu’à cette date : {0}', end)}
      </Txt>
      {end && manageUrl ? (
        <Button
          kind="plain" label={tr('Gérer ou arrêter mon abonnement')}
          onPress={() => void Linking.openURL(manageUrl).catch(() => notice(tr('Ouverture impossible'), tr('Passe par les réglages de ton magasin d’applications.')))}
        />
      ) : null}
    </Card>
  );
}

function Offers() {
  const c = useColors();
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState<'buy' | 'restore' | null>(null);

  const load = useCallback(() => {
    fetchOffers().then((list) => { setOffers(list); setFailed(!list.length); }, () => setFailed(true));
  }, []);
  useEffect(load, [load]);
  const offer = offers?.find((o) => o.id === picked) ?? offers?.[0];

  const buy = async (o: Offer) => {
    setBusy('buy');
    try {
      if ((await purchase(o)) === 'pending') notice(tr('Paiement en attente'), tr('Premium s’ouvrira dès que ton magasin d’applications l’aura validé.'));
    } catch {
      notice(tr('Achat impossible'), tr('Rien n’est confirmé pour l’instant. Vérifie ta connexion puis réessaie.'));
    }
    setBusy(null);
  };
  const recover = async () => {
    setBusy('restore');
    try {
      if (!(await restore())) notice(tr('Aucun achat trouvé'), tr('Vérifie que tu utilises le même compte de magasin que lors de l’achat.'));
    } catch {
      notice(tr('Vérification impossible'), tr('Vérifie ta connexion puis réessaie.'));
    }
    setBusy(null);
  };

  return (
    <>
      {offer ? (
        <>
          {LAUNCH_PRICE ? (
            <Row>
              <Icon name="star" size={22} color={c.gold} />
              <Txt v="heading" style={{ flex: 1 }}>{tr('Prix de lancement')}</Txt>
            </Row>
          ) : null}
          <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
            {offers!.map((o) => {
              const on = o === offer;
              return (
                <Pressable
                  key={o.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setPicked(o.id)}
                  style={{ borderRadius: 14, padding: 16, borderWidth: 2, borderColor: on ? c.accent : c.line, backgroundColor: c.surface }}>
                  <Row>
                    <View style={{ flex: 1 }}>
                      <Txt v="strong">{NAMES[o.kind]}</Txt>
                      {o.saving ? <Txt v="label" c="gold">{tr('{0} % de moins qu’au mois', o.saving)}</Txt> : null}
                      {o.trial || o.perMonth ? (
                        <Txt v="small" c="muted">{[o.trial && tr('Essai gratuit de {0}', o.trial), o.perMonth && tr('{0} par mois', o.perMonth)].filter(Boolean).join(', ')}</Txt>
                      ) : null}
                    </View>
                    <Txt v="heading">{o.price}</Txt>
                    <View style={{ width: 22 }}>{on ? <Icon name="check" color={c.accent} /> : null}</View>
                  </Row>
                </Pressable>
              );
            })}
          </View>
          <Button label={buttonLabel(offer)} busy={busy === 'buy'} disabled={!!busy} onPress={() => buy(offer)} />
          <Txt v="small" c="muted">{termsOf(offer)}</Txt>
        </>
      ) : failed ? (
        <Empty title={tr('Offres indisponibles')} text={tr('Le magasin d’applications ne répond pas. Vérifie ta connexion.')} action={<Button kind="plain" label={tr('Réessayer')} onPress={() => { setFailed(false); load(); }} />} />
      ) : <Loading />}
      <Button kind="plain" label={tr('Retrouver mon achat')} busy={busy === 'restore'} disabled={!!busy} onPress={recover} />
      <Txt v="small" c="muted" style={{ textAlign: 'center' }}>
        {tr('Le suivi des séances, les exercices, le bilan du matin, la météo du corps, les amis, l’export et tout ton historique restent gratuits. Premium ne donne ni XP, ni avantage au classement.')}
      </Txt>
      <Row style={{ justifyContent: 'center', gap: 24 }}>
        {[[tr('Conditions'), TERMS_URL], [tr('Confidentialité'), PRIVACY_URL]].map(([label, url]) => (url ? (
          <Pressable key={label} accessibilityRole="link" hitSlop={12} onPress={() => void WebBrowser.openBrowserAsync(url)}>
            <Txt v="small" c="accent">{label}</Txt>
          </Pressable>
        ) : null))}
      </Row>
    </>
  );
}
