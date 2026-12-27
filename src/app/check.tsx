import { router } from 'expo-router';
import { useState } from 'react';

import { exerciseName, getExercise, ZONES, type Zone } from '@/data/catalog';
import { tr } from '@/i18n';
import { dayKey } from '@/lib/format';
import { planFor } from '@/lib/mood';
import type { Level } from '@/lib/types';
import { getState, saveCheck, useStore } from '@/store/store';
import { Choice, Info } from '@/ui/blocks';
import { notice } from '@/ui/dialogs';
import { Button, Card, Chip, GlossCard, Page, Row, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';

/** Nuit déjà mesurée par la montre, sinon à renseigner. */
const nightFrom = (min: number | null | undefined): Level | null => (!min ? null : min < 360 ? 1 : min < 420 ? 2 : 3);

export default dailyScreen(CheckScreen);

function CheckScreen() {
  const active = useStore((s) => s.active);
  const [today] = useState(() => dayKey(Date.now()));
  const [first] = useState(() => {
    const s = getState();
    return {
      known: s.checks.find((c) => c.date === today),
      night: nightFrom(s.health.find((h) => h.date === today)?.sleepMin),
    };
  });
  const [sleep, setSleep] = useState<Level | null>(first.known?.sleep ?? first.night);
  const [energy, setEnergy] = useState<Level | null>(first.known?.energy ?? null);
  const [sore, setSore] = useState<Level | null>(first.known?.sore ?? null);
  const [zones, setZones] = useState<Zone[]>(first.known?.zones ?? []);
  const ready = sleep && energy && sore;
  const plan = ready ? planFor({ sleep, energy, sore }) : null;
  const started = !!active?.exercises.some((e) => e.sets.some((s) => s.done));
  const worked = [...new Set(active?.exercises.flatMap((e) => getExercise(e.exerciseId)?.zone ?? []) ?? [])];
  const choices = worked.length ? worked : (Object.keys(ZONES) as Zone[]).filter((z) => z !== 'cardio');
  const changes = plan && (plan.level !== 'normal' || (sore === 3 && zones.length > 0));

  const save = (apply: boolean) => {
    if (!ready) return;
    const aside = saveCheck({ date: today, sleep, energy, sore, zones: sore === 3 ? zones : [] }, apply);
    router.back();
    if (aside.length) notice(tr('Mis de côté aujourd’hui'), tr('{0}. Tu les retrouveras à la prochaine séance.', aside.map(exerciseName).join(', ')));
  };

  return (
    <Page>
      <Txt v="title">{tr('Comment tu te sens ?')}</Txt>
      <Txt c="muted">{tr('Trois réponses et ta séance s’adapte.')}</Txt>
      <Card>
        <Choice
          label={tr('Ta nuit')} value={sleep} onChange={setSleep}
          options={[{ value: 1, label: tr('Moins de 6 h') }, { value: 2, label: tr('6 à 7 h') }, { value: 3, label: tr('7 h ou plus') }]}
        />
        {first.night && !first.known ? <Txt v="small" c="muted">{tr('Rempli d’après ta montre.')}</Txt> : null}
        <Choice
          label={tr('Ton énergie')} value={energy} onChange={setEnergy}
          options={[{ value: 1, label: tr('Basse') }, { value: 2, label: tr('Moyenne') }, { value: 3, label: tr('Haute') }]}
        />
        <Choice
          label={tr('Tes courbatures')} value={sore} onChange={setSore}
          options={[{ value: 1, label: tr('Aucune') }, { value: 2, label: tr('Légères') }, { value: 3, label: tr('Fortes') }]}
        />
        {sore === 3 ? (
          <>
            <Txt v="small" c="muted">{tr('Où ça tire ? Je mets ces exercices de côté aujourd’hui.')}</Txt>
            <Row style={{ flexWrap: 'wrap' }}>
              {choices.map((z) => (
                <Chip
                  key={z} label={ZONES[z]} on={zones.includes(z)}
                  onPress={() => setZones(zones.includes(z) ? zones.filter((x) => x !== z) : [...zones, z])}
                />
              ))}
            </Row>
          </>
        ) : null}
      </Card>
      {plan ? (
        <GlossCard>
          <Txt v="heading" c="onGloss">{plan.title}</Txt>
          <Txt c="onGlossMuted">{plan.text}</Txt>
        </GlossCard>
      ) : null}
      {active && !started && changes ? (
        <>
          <Button label={tr('Adapter ma séance')} disabled={!ready} onPress={() => save(true)} />
          <Button kind="plain" label={tr('Garder la séance prévue')} onPress={() => save(false)} />
        </>
      ) : (
        <Button label={tr('Enregistrer')} disabled={!ready} onPress={() => save(false)} />
      )}
      <Info
        icon="shield" title={tr('Écoute-toi d’abord')}
        text={tr('Une douleur vive ou qui dure n’est pas une courbature. Dans ce cas, arrête et parles-en à un professionnel de santé. Tes réponses restent sur ce téléphone.')}
      />
    </Page>
  );
}
