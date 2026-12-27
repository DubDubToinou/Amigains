import { useState } from 'react';

import { dayKey, dayTime, num } from '@/lib/format';
import { connectHealth, HEALTH_SOURCE, openHealthSettings } from '@/lib/health';
import { syncHealth } from '@/lib/health-sync';
import { setHealthLinked, useStore } from '@/store/store';
import { Curve, Figure, Info } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { useNow } from '@/ui/hooks';
import { Button, Card, Empty, Page, Row, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';

const hours = (min: number) => `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;

export default dailyScreen(Health);

function Health() {
  const linked = useStore((s) => s.healthLinked);
  const health = useStore((s) => s.health);
  const today = dayKey(useNow(60000));
  const [busy, setBusy] = useState(false);

  if (!HEALTH_SOURCE)
    return <Page><Empty title="Seulement sur téléphone" text="Le lien passe par Apple Santé sur iPhone et par Health Connect sur Android." /></Page>;

  const refresh = async (days: number) => {
    try {
      await syncHealth(days);
      return true;
    } catch {
      notice('Lecture impossible', `Vérifie les autorisations d’Amigains dans ${HEALTH_SOURCE}.`);
      return false;
    }
  };
  const link = async () => {
    setBusy(true);
    const access = await connectHealth();
    if (access === 'ok') {
      setHealthLinked(true);
      await refresh(14);
    } else if (access === 'refused') notice('Accès refusé', `Tu peux changer d’avis dans ${HEALTH_SOURCE}.`);
    else notice(`${HEALTH_SOURCE} est introuvable`, 'Installe ou mets à jour cette application, puis réessaie.');
    setBusy(false);
  };

  if (!linked)
    return (
      <Page>
        <Txt v="title">Le lien avec ta montre</Txt>
        <Txt c="muted">Si ta montre envoie ses mesures à {HEALTH_SOURCE}, Amigains peut les lire. Tu n’as plus rien à noter.</Txt>
        <Card>
          <Info icon="moon" title="Ton sommeil" text="Il remplit la météo du corps avant ta séance." />
          <Info icon="walk" title="Tes pas" text="Ils comptent dans ta semaine." />
          <Info icon="heart" title="Ton cœur au repos" text="Pour suivre ta forme sur la durée." />
        </Card>
        <Info icon="lock" title="Ça reste sur ton téléphone" text="Amigains lit ces trois mesures, n’écrit rien et ne les envoie nulle part." />
        <Button label={`Relier ${HEALTH_SOURCE}`} busy={busy} onPress={link} />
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
      <Txt v="title">Aujourd’hui</Txt>
      <Card>
        <Row>
          <Figure value={now?.sleepMin ? hours(now.sleepMin) : '–'} label="cette nuit" />
          <Figure value={now?.steps ? num(now.steps) : '–'} label="pas" />
          <Figure value={now?.restingHr ? String(now.restingHr) : '–'} label="battements par minute" />
        </Row>
      </Card>
      {nights.length > 1 ? <Card><Txt v="heading">Tes nuits, en heures</Txt><Curve line={nights} label="Durée de tes dernières nuits" /></Card> : null}
      {beats.length > 1 ? <Card><Txt v="heading">Ton cœur au repos</Txt><Curve line={beats} label="Ton cœur au repos ces derniers jours" /><Txt v="small" c="muted">Ce chiffre varie avec la fatigue, le stress ou un rhume. Amigains ne donne pas d’avis médical.</Txt></Card> : null}
      {recent.length ? null : (
        <Info icon="heart" title="Aucune mesure reçue" text={`Vérifie que ta montre envoie ses données à ${HEALTH_SOURCE} et qu’Amigains a le droit de les lire.`} />
      )}
      <Button label="Actualiser" busy={busy} onPress={async () => { setBusy(true); await refresh(14); setBusy(false); }} />
      <Button kind="plain" label={`Ouvrir ${HEALTH_SOURCE}`} onPress={openHealthSettings} />
      <Button
        kind="danger" label="Couper le lien"
        onPress={async () => {
          if (await confirm('Couper le lien ?', 'Les mesures déjà lues sont effacées d’Amigains. Elles restent dans ta montre.', 'Couper')) setHealthLinked(false);
        }}
      />
    </Page>
  );
}
