import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { FIRST_COINS, STEP_COINS } from '@/data/firsts';
import { tr } from '@/i18n';
import { trackStates } from '@/lib/firsts';
import { plural } from '@/lib/format';
import { toggleStep, useStore } from '@/store/store';
import { Info, Timeline } from '@/ui/blocks';
import { useCoinGains } from '@/ui/coin-burst';
import { confirm } from '@/ui/dialogs';
import { Icon } from '@/ui/icons';
import { Button, Card, GlossCard, Meter, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export default function Firsts() {
  useCoinGains();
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
      <Txt v="title">{tr('Premières fois')}</Txt>
      <Txt c="muted">{tr('Des objectifs qui ne sont pas que des kilos.')}</Txt>
      <GlossCard>
        <Txt v="heading" c="onGloss">{track.title}</Txt>
        <Txt c="onGlossMuted">{finished ? tr('C’est fait. Bravo.') : tr('Encore {0}. {1}.', plural(left, 'étape'), track.hint)}</Txt>
      </GlossCard>
      <Timeline
        items={track.steps.map((s, i) => ({
          key: s.id, title: s.label,
          state: i < next ? 'done' as const : i === track.steps.length - 1 ? 'final' as const : i === next ? 'now' as const : 'next' as const,
          text: i < next ? tr('Fait') : i === track.steps.length - 1 ? tr('{0} jetons', FIRST_COINS + STEP_COINS) : i === next ? tr('C’est ton étape. {0} jetons', STEP_COINS) : tr('Se débloque ensuite'),
        }))}
      />
      {step ? (
        <>
          <Button
            label={tr('J’ai réussi cette étape')} icon="check"
            onPress={async () => {
              if (await confirm(tr('Tu l’as vraiment fait ?'), tr('« {0} ». Personne ne vérifie : c’est entre toi et toi.', step.label), tr('Oui, réussi'))) toggleStep(step.id);
            }}
          />
          {step.exerciseId ? (
            <Button
              kind="plain" label={tr('Voir l’exercice')}
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: step.exerciseId! } })}
            />
          ) : null}
          {step.proof?.bodyweight && !weights.length ? (
            <Txt v="small" c="muted">{tr('Ajoute une pesée dans l’onglet Objectifs pour que cette étape se valide toute seule.')}</Txt>
          ) : null}
        </>
      ) : null}
      {steps.length && steps.some((s) => track.steps.some((x) => x.id === s.id)) ? (
        <Button
          kind="plain" label={tr('Annuler ma dernière étape cochée')}
          onPress={() => toggleStep(steps.filter((s) => track.steps.some((x) => x.id === s.id)).at(-1)!.id)}
        />
      ) : null}
      <Card>
        <Txt v="heading">{tr('Tes autres premières fois')}</Txt>
        {states.filter((t) => t !== current).map((t) => (
          <Pressable
            key={t.track.id} accessibilityRole="button" onPress={() => setPicked(t.track.id)}
            style={({ pressed }) => ({ gap: 8, opacity: pressed ? 0.6 : 1 })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="strong" style={{ flex: 1 }}>{t.track.title}</Txt>
              {t.finished ? <Icon name="medal" size={20} color={c.gold} /> : <Txt v="small" c="muted">{tr('{0} sur {1}', t.next, t.track.steps.length)}</Txt>}
            </Row>
            <Meter ratio={t.next / t.track.steps.length} color={t.finished ? c.goldFill : c.accent} label={t.track.title} />
          </Pressable>
        ))}
      </Card>

        <Info icon="bolt" title={tr('Ça se valide aussi tout seul')} text={tr('Quand une séance prouve une étape, elle se coche. Réussir une étape valide celles d’avant.')} />

    </Page>
  );
}
