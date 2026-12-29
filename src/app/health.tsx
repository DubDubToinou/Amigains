import { useState } from 'react';

import { tr } from '@/i18n';
import { dayKey, dayTime, num } from '@/lib/format';
import { connectHealth, HEALTH_SOURCE, openHealthSettings } from '@/lib/health';
import { syncHealth } from '@/lib/health-sync';
import { setHealthLinked, useStore } from '@/store/store';
import { Curve, Figure, Info } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { useNow } from '@/ui/hooks';
import { Button, Card, Empty, Page, Row, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';

/** L'application Santé du téléphone, nommée dans la langue affichée. */
const source = () => tr(HEALTH_SOURCE ?? '');

const hours = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;

export default dailyScreen(Health);

function Health() {
  const linked = useStore((s) => s.healthLinked);
  const health = useStore((s) => s.health);
  const today = dayKey(useNow(60000));
  const [busy, setBusy] = useState(false);

  if (!HEALTH_SOURCE)
    return <Page><Empty title={tr('Seulement sur téléphone')} text={tr('Le lien passe par Apple Santé sur iPhone et par Health Connect sur Android.')} /></Page>;

  const refresh = async (days: number) => {
    try {
      await syncHealth(days);
      return true;
    } catch {
      notice(tr('Lecture impossible'), tr('Vérifie les autorisations d’Amigains dans {0}.', source()));
      return false;
    }
  };
  const link = async () => {
    setBusy(true);
    const access = await connectHealth();
    if (access === 'ok') {
      setHealthLinked(true);
      await refresh(14);
    } else if (access === 'refused') notice(tr('Accès refusé'), tr('Tu peux changer d’avis dans {0}.', source()));
    else notice(tr('{0} est introuvable', source()), tr('Installe ou mets à jour cette application, puis réessaie.'));
    setBusy(false);
  };

  if (!linked)
    return (
      <Page>
        <Txt v="title">{tr('Le lien avec ta montre')}</Txt>
        <Txt c="muted">{tr('Si ta montre envoie ses mesures à {0}, Amigains peut les lire. Tu n’as plus rien à noter.', source())}</Txt>
        <Card>
          <Info icon="moon" title={tr('Ton sommeil')} text={tr('Il remplit la météo du corps avant ta séance.')} />
          <Info icon="walk" title={tr('Tes pas')} text={tr('Ils comptent dans ta semaine.')} />
          <Info icon="heart" title={tr('Ton cœur au repos')} text={tr('Pour suivre ta forme sur la durée.')} />
        </Card>
        <Info icon="lock" title={tr('Ça reste sur ton téléphone')} text={tr('Amigains lit ces trois mesures, n’écrit rien et ne les envoie nulle part.')} />
        <Button label={tr('Relier {0}', source())} busy={busy} onPress={link} />
      </Page>
    );

  const now = health.find((d) => d.date === today);
  const recent = health.slice(-14);
  const curve = (pick: (d: (typeof health)[number]) => number | null) =>
    recent.flatMap((d) => { const y = pick(d); return y ? [{ x: dayTime(d.date), y }] : []; });
  const nights = curve((d) => d.sleepMin && Math.round(d.sleepMin / 6) / 10);
  const beats = curve((d) => d.restingHr);

  return (
    <Page>
      <Txt v="title">{tr('Aujourd’hui')}</Txt>
      <Card>
        <Row>
          <Figure value={now?.sleepMin ? hours(now.sleepMin) : '–'} label={tr('cette nuit')} />
          <Figure value={now?.steps ? num(now.steps) : '–'} label={tr('pas')} />
          <Figure value={now?.restingHr ? String(now.restingHr) : '–'} label={tr('battements par minute')} />
        </Row>
      </Card>
      {nights.length > 1 ? <Card><Txt v="heading">{tr('Tes nuits, en heures')}</Txt><Curve line={nights} label={tr('Durée de tes dernières nuits')} /></Card> : null}
      {beats.length > 1 ? <Card><Txt v="heading">{tr('Ton cœur au repos')}</Txt><Curve line={beats} label={tr('Ton cœur au repos ces derniers jours')} /><Txt v="small" c="muted">{tr('Ce chiffre varie avec la fatigue, le stress ou un rhume. Amigains ne donne pas d’avis médical.')}</Txt></Card> : null}
      {recent.length ? null : (
        <Info icon="heart" title={tr('Aucune mesure reçue')} text={tr('Vérifie que ta montre envoie ses données à {0} et qu’Amigains a le droit de les lire.', source())} />
      )}
      <Button label={tr('Actualiser')} busy={busy} onPress={async () => { setBusy(true); await refresh(14); setBusy(false); }} />
      <Button kind="plain" label={tr('Ouvrir {0}', source())} onPress={openHealthSettings} />
      <Button
        kind="danger" label={tr('Couper le lien')}
        onPress={async () => {
          if (await confirm(tr('Couper le lien ?'), tr('Les mesures déjà lues sont effacées d’Amigains. Elles restent dans ta montre.'), tr('Couper'), 'danger')) setHealthLinked(false);
        }}
      />
    </Page>
  );
}
