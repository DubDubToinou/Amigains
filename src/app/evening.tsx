import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';

import { getExercise, searchExercises, ZONES, type Zone } from '@/data/catalog';
import { tr } from '@/i18n';
import { ago, clock, dayKey } from '@/lib/format';
import { saveEvening, useStore } from '@/store/store';
import { Disc } from '@/ui/blocks';
import { useCoinGains } from '@/ui/coin-burst';
import { useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Field, GlossCard, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';
import { useColors } from '@/ui/theme';

const [INHALE, EXHALE, BREATH_SEC, HOLD_SEC] = [4, 6, 180, 40];
type Step = 'accueil' | 'souffle' | 'etirements' | 'note' | 'fin';

export default dailyScreen(Evening);

function Evening() {
  useCoinGains();
  const now = useNow(60000);
  const c = useColors();
  const [step, setStep] = useState<Step>('accueil');
  const workouts = useStore((s) => s.workouts);
  const evenings = useStore((s) => s.evenings);
  const today = dayKey(now);
  const last = workouts[0] && now - workouts[0].startedAt < 36 * 3600000 ? workouts[0] : null;
  const stretches = useMemo(() => {
    const zones = last ? [...new Set(last.exercises.flatMap((e) => getExercise(e.exerciseId)?.zone ?? []))] : [];
    const wanted: Zone[] = [...zones, 'dos', 'cuisses', 'epaules'];
    return [...new Set(wanted)].flatMap((zone) => searchExercises({ zone }).find((e) => e.stretch && e.equipment === 'poids-du-corps' && !/assist|ballon/i.test(e.fr)) ?? []).slice(0, 3);
  }, [last]);
  const done = evenings.some((e) => e.date === today);
  const order: Step[] = ['souffle', 'etirements', 'note'];
  const rank = order.indexOf(step);
  const right = (s: Step) => {
    const i = order.indexOf(s);
    if (step === 'fin' || (rank >= 0 && i < rank)) return <Icon name="check" color={c.accent} />;
    return i === rank ? <Txt v="label" c="accent">{tr('En cours')}</Txt> : <View />;
  };

  return (
    <Page>
      <Txt v="title">{tr('Ta soirée')}</Txt>
      {step === 'accueil' ? (
        <GlossCard>
          <Txt v="heading" c="onGloss">{done ? tr('Déjà fait ce soir') : tr('Sept minutes pour bien récupérer')}</Txt>
          <Txt c="onGlossMuted">{done ? tr('Tu peux recommencer si ça te fait du bien.') : tr('Baisse la lumière, pose-toi, et laisse-toi guider.')}</Txt>
        </GlossCard>
      ) : null}
      {step === 'souffle' ? <Breath onDone={() => setStep('etirements')} /> : null}
      {step === 'etirements' ? <Stretches ids={stretches.map((e) => e.id)} onDone={() => setStep('note')} /> : null}
      {step === 'note' ? <Note onDone={(text) => { saveEvening(text); setStep('fin'); }} /> : null}
      {step === 'fin' ? (
        <GlossCard>
          <Txt v="heading" c="onGloss">{tr('Bonne nuit')}</Txt>
          <Txt c="onGlossMuted">{tr('Le meilleur complément pour progresser, c’est le sommeil. Vise au moins sept heures.')}</Txt>
        </GlossCard>
      ) : null}

      <Card>
        <ListRow title={tr('Respirer')} subtitle={tr('3 minutes')} left={<Disc icon="moon" />} right={right('souffle')} />
        <ListRow
          title={tr('S’étirer')} left={<Disc icon="stretch" />} right={right('etirements')}
          subtitle={last ? tr('2 minutes, choisi d’après ta séance : {0}', [...new Set(stretches.map((e) => ZONES[e.zone].toLowerCase()))].join(', ')) : tr('2 minutes, tout en douceur')}
        />
        <ListRow title={tr('Écrire une bonne chose du jour')} subtitle={tr('Une phrase, pour toi')} left={<Disc icon="heart" />} right={right('note')} />
      </Card>
      {step === 'accueil' ? <Button label={tr('Commencer')} icon="play" onPress={() => setStep('souffle')} /> : null}
      {step === 'fin' ? <Button label={tr('Terminer')} onPress={() => router.back()} /> : null}
      {rank >= 0 ? <Button kind="plain" label={tr('Passer cette étape')} onPress={() => setStep(order[rank + 1] ?? 'fin')} /> : null}

      {(step === 'accueil' || step === 'fin') && evenings.some((e) => e.note) ? (
        <Card>
          <Txt v="heading">{tr('Tes bonnes choses')}</Txt>
          {evenings.filter((e) => e.note).slice(-7).reverse().map((e) => (
            <View key={e.date}>
              <Txt>{e.note}</Txt>
              <Txt v="small" c="muted">{e.date === today ? tr('Aujourd’hui') : ago(Date.parse(`${e.date}T21:00:00`), now)}</Txt>
            </View>
          ))}
          <Txt v="small" c="muted">{tr('Elles restent sur ce téléphone.')}</Txt>
        </Card>
      ) : null}
    </Page>
  );
}

function Breath({ onDone }: { onDone: () => void }) {
  const c = useColors();
  const [start] = useState(() => Date.now());
  const [scale] = useState(() => new Animated.Value(0.62));
  const now = useNow(200);
  const sec = Math.max(0, (now - start) / 1000);
  const phase = sec % (INHALE + EXHALE);
  const inhale = phase < INHALE;
  const left = Math.ceil(inhale ? INHALE - phase : INHALE + EXHALE - phase);
  const over = sec >= BREATH_SEC;

  useEffect(() => {
    let loop: Animated.CompositeAnimation | null = null;
    let live = true;
    const to = (toValue: number, s: number) =>
      Animated.timing(scale, { toValue, duration: s * 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: Platform.OS !== 'web' });
    // Animations réduites : le cercle reste fixe, le texte et le décompte guident seuls.
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced || !live) return;
      loop = Animated.loop(Animated.sequence([to(1, INHALE), to(0.62, EXHALE)]));
      loop.start();
    });
    const awake = activateKeepAwakeAsync('soiree').catch(() => {});
    return () => {
      live = false;
      loop?.stop();
      void awake.then(() => deactivateKeepAwake('soiree')).catch(() => {});
    };
  }, [scale]);
  useEffect(() => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
  }, [inhale]);
  useEffect(() => {
    if (over) onDone();
  }, [over, onDone]);

  return (
    <GlossCard>
      <View style={{ height: 220, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', width: 210, height: 210, borderRadius: 105, backgroundColor: c.glossLine, opacity: 0.55, transform: [{ scale }] }} />
        <View style={{ width: 126, height: 126, borderRadius: 63, backgroundColor: '#2BD98A', alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="heading" style={{ color: '#06140E' }}>{inhale ? tr('Inspire') : tr('Expire')}</Txt>
          <Txt v="title" style={{ color: '#06140E' }}>{left}</Txt>
        </View>
      </View>
      <Txt c="onGloss" style={{ textAlign: 'center' }}>{tr('Encore {0}. Si la tête tourne, respire normalement.', clock(Math.max(0, BREATH_SEC - sec)))}</Txt>
    </GlossCard>
  );
}

function Stretches({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const [start, setStart] = useState(() => Date.now());
  const [at, setAt] = useState(0);
  const now = useNow(250);
  const left = HOLD_SEC - Math.floor(Math.max(0, now - start) / 1000);
  const e = getExercise(ids[at] ?? '');
  const next = () => {
    if (at + 1 >= ids.length) return onDone();
    setAt(at + 1);
    setStart(Date.now());
  };
  const over = left <= 0;
  useEffect(() => {
    if (over && Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [over]);
  if (!e) return <Button label={tr('Continuer')} onPress={onDone} />;
  return (
    <GlossCard>
      <Txt v="small" c="onGlossMuted">{tr('Étirement {0} sur {1}', at + 1, ids.length)}</Txt>
      <Txt v="heading" c="onGloss">{e.name}</Txt>
      <Txt c="onGlossMuted">{e.steps.slice(0, 3).join(' ')}</Txt>
      <Row>
        <Txt v="hero" c="onGloss" style={{ flex: 1 }}>{clock(Math.max(0, left))}</Txt>
        <Button kind="plain" label={at + 1 >= ids.length ? tr('Terminé') : tr('Suivant')} onPress={next} />
      </Row>
      <Meter ratio={left / HOLD_SEC} color="#FFFFFF" label={tr('Temps restant')} />
      <Txt v="small" c="onGlossMuted">{tr('Va jusqu’à sentir que ça tire, jamais jusqu’à la douleur.')}</Txt>
    </GlossCard>
  );
}

function Note({ onDone }: { onDone: (text: string) => void }) {
  const [text, setText] = useState('');
  return (
    <Card>
      <Txt v="heading">{tr('Une bonne chose aujourd’hui ?')}</Txt>
      <Field label={tr('Une phrase suffit')} value={text} onChangeText={setText} maxLength={200} multiline style={{ minHeight: 80, textAlignVertical: 'top' }} />
      <Button label={tr('Garder')} onPress={() => onDone(text)} />
    </Card>
  );
}
