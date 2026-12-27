import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { FIRST_COINS, STEP_COINS } from '@/data/firsts';
import { trackStates } from '@/lib/firsts';
import { plural } from '@/lib/format';
import { toggleStep, useStore } from '@/store/store';
import { Info, Timeline } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import { Icon } from '@/ui/icons';
import { Button, Card, GlossCard, Meter, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export default function Firsts() {
  const c = useColors();
  const params = useLocalSearchParams<{ track?: string }>();
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const steps = useStore((s) => s.steps);
  const states = trackStates(workouts, weights, steps);
  const [picked, setPicked] = useState(params.track ?? states.find((t) => t.next > 0 && !t.finished)?.track.id ?? states[0].track.id);
  const current = states.find((t) => t.track.id === picked) ?? states[0];
  const { track, next, finished } = current;
  const step = track.steps[next];
  const left = track.steps.length - next;

  return (
    <Page>
      <Txt v="title">Premières fois</Txt>
      <Txt c="muted">Des objectifs qui ne sont pas que des kilos.</Txt>
      <GlossCard>
        <Txt v="heading" c="onGloss">{track.title}</Txt>
        <Txt c="onGlossMuted">{finished ? 'C’est fait. Bravo.' : `Encore ${plural(left, 'étape')}. ${track.hint}.`}</Txt>
      </GlossCard>
      <Timeline
        items={track.steps.map((s, i) => ({
          key: s.id, title: s.label,
          state: i < next ? 'done' as const : i === track.steps.length - 1 ? 'final' as const : i === next ? 'now' as const : 'next' as const,
          text: i < next ? 'Fait' : i === track.steps.length - 1 ? `${FIRST_COINS + STEP_COINS} jetons` : i === next ? `C’est ton étape. ${STEP_COINS} jetons` : 'Se débloque ensuite',
        }))}
      />
      {step ? (
        <>
          <Button
            label="J’ai réussi cette étape" icon="check"
            onPress={async () => {
              if (await confirm('Tu l’as vraiment fait ?', `« ${step.label} ». Personne ne vérifie : c’est entre toi et toi.`, 'Oui, réussi')) toggleStep(step.id);
            }}
          />
          {step.exerciseId ? (
            <Button
              kind="plain" label="Voir l’exercice"
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: step.exerciseId! } })}
            />
          ) : null}
          {step.proof?.bodyweight && !weights.length ? (
            <Txt v="small" c="muted">Ajoute une pesée dans l’onglet Objectifs pour que cette étape se valide toute seule.</Txt>
          ) : null}
        </>
      ) : null}
      {steps.length && steps.some((s) => track.steps.some((x) => x.id === s.id)) ? (
        <Button
          kind="plain" label="Annuler ma dernière étape cochée"
          onPress={() => toggleStep(steps.filter((s) => track.steps.some((x) => x.id === s.id)).at(-1)!.id)}
        />
      ) : null}
      <Card>
        <Txt v="heading">Tes autres premières fois</Txt>
        {states.filter((t) => t !== current).map((t) => (
          <Pressable
            key={t.track.id} accessibilityRole="button" onPress={() => setPicked(t.track.id)}
            style={({ pressed }) => ({ gap: 8, opacity: pressed ? 0.6 : 1 })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="strong" style={{ flex: 1 }}>{t.track.title}</Txt>
              {t.finished ? <Icon name="medal" size={20} color={c.gold} /> : <Txt v="small" c="muted">{t.next} sur {t.track.steps.length}</Txt>}
            </Row>
            <Meter ratio={t.next / t.track.steps.length} color={t.finished ? c.goldFill : c.accent} label={t.track.title} />
          </Pressable>
        ))}
      </Card>

        <Info icon="bolt" title="Ça se valide aussi tout seul" text="Quand une séance prouve une étape, elle se coche. Réussir une étape valide celles d’avant." />

    </Page>
  );
}
