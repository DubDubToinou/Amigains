import { router } from 'expo-router';
import { useState } from 'react';

import { createChallenge, type Metric } from '@/lib/community';
import { dayKey, parseNum } from '@/lib/format';
import { notice } from '@/ui/dialogs';
import { Button, Chip, Field, Page, Row, Txt } from '@/ui/kit';
import { attempt, WithAccount } from '@/ui/social';

const METRICS: { value: Metric; label: string; field: string; placeholder: string }[] = [
  { value: 'sessions', label: 'Séances', field: 'Nombre de séances', placeholder: '12' },
  { value: 'volume', label: 'Volume', field: 'Volume à soulever (kg)', placeholder: '40000' },
  { value: 'minutes', label: 'Temps', field: 'Minutes d’entraînement', placeholder: '600' },
];
const DAYS = [7, 14, 30, 90];

export default function ChallengeNew() {
  const [title, setTitle] = useState('');
  const [metric, setMetric] = useState<Metric>('sessions');
  const [target, setTarget] = useState('');
  const [days, setDays] = useState(30);
  const [busy, setBusy] = useState(false);
  const m = METRICS.find((x) => x.value === metric)!;
  const create = async () => {
    const n = parseNum(target);
    if (title.trim().length < 3) return notice('Titre trop court', 'Écris au moins 3 caractères.');
    if (!n) return notice('Cible manquante', 'Indique un nombre supérieur à zéro.');
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days - 1);
    setBusy(true);
    await attempt(async () => {
      const id = await createChallenge({ title: title.trim(), metric, target: n, starts_on: dayKey(now), ends_on: dayKey(end) });
      router.replace({ pathname: '/challenge/[id]', params: { id } });
    });
    setBusy(false);
  };
  return (
    <Page>
      <WithAccount>
        {() => (
          <>
            <Field label="Titre" placeholder="Janvier en forme" value={title} onChangeText={setTitle} maxLength={60} />
            <Txt v="small" style={{ fontWeight: '600' }}>On compte quoi ?</Txt>
            <Row style={{ flexWrap: 'wrap' }}>
              {METRICS.map((x) => <Chip key={x.value} label={x.label} on={x.value === metric} onPress={() => setMetric(x.value)} />)}
            </Row>
            <Field label={m.field} placeholder={m.placeholder} keyboardType="number-pad" value={target} onChangeText={setTarget} maxLength={8} />
            <Txt v="small" style={{ fontWeight: '600' }}>Durée, à partir d’aujourd’hui</Txt>
            <Row style={{ flexWrap: 'wrap' }}>
              {DAYS.map((d) => <Chip key={d} label={`${d} jours`} on={d === days} onPress={() => setDays(d)} />)}
            </Row>
            <Button label="Lancer le défi" busy={busy} onPress={create} />
            <Txt v="small" c="muted">Toute personne connectée peut le rejoindre. Tu y participes d’office.</Txt>
          </>
        )}
      </WithAccount>
    </Page>
  );
}
