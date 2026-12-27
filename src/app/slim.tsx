import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { tr } from '@/i18n';
import { MAX_LOSS, proteinToday, weeklyChange, weightTrend } from '@/lib/food';
import { addDays, dayKey, dayLabel, dayTime, kg, num, parseNum, plural, shortDate } from '@/lib/format';
import { topExercises } from '@/lib/stats';
import { bestOf, weekStart } from '@/lib/workout';
import { usePremium } from '@/lib/premium';
import { logWaist, logWeight, useStore } from '@/store/store';
import { Curve, Figure, Info } from '@/ui/blocks';
import { notice } from '@/ui/dialogs';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Field, GlossCard, Meter, Page, Row, Txt } from '@/ui/kit';

const signed = (n: number, unit: string) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))} ${unit}`;
const round1 = (n: number) => Math.round(n * 10) / 10;

export default function Slim() {
  const { locked } = usePremium();
  const now = useNow(60000);
  const p = useProgress();
  const weights = useStore((s) => s.weights);
  const waists = useStore((s) => s.waists);
  const workouts = useStore((s) => s.workouts);
  const meals = useStore((s) => s.meals);
  const goal = useStore((s) => s.food.proteinGoal);
  const health = useStore((s) => s.health);
  const rests = useStore((s) => s.rests);
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');

  const from = addDays(dayKey(now), -84);
  const shown = weights.filter((w) => w.date >= from);
  const trend = weightTrend(weights).filter((t) => t.at >= dayTime(from));
  const change = weeklyChange(weights);
  const delta = trend.length > 1 ? round1(trend[trend.length - 1].kg - trend[0].kg) : null;
  const sinceWaist = waists.filter((w) => w.date >= from);
  const waistDelta = sinceWaist.length > 1 ? round1(sinceWaist[sinceWaist.length - 1].cm - sinceWaist[0].cm) : null;

  // La force d'aujourd'hui face à celle d'il y a six semaines, sur l'exercice le plus pratiqué.
  const cut = now - 42 * 86400000;
  const main = topExercises(workouts.filter((w) => w.startedAt > cut))[0]?.exerciseId;
  const recent = main ? bestOf(workouts.filter((w) => w.startedAt > now - 21 * 86400000), main).e1rm : 0;
  const before = main ? bestOf(workouts.filter((w) => w.startedAt > cut - 42 * 86400000 && w.startedAt <= cut), main).e1rm : 0;
  const strength = main && recent && before ? recent / before : null;

  const monday = dayKey(weekStart(now));
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).filter((d) => d <= dayKey(now));
  const protein = goal ? days.filter((d) => proteinToday(meals, d) >= goal * 0.9).length : null;
  const steps = health.filter((h) => h.date >= monday).reduce((n, h) => n + (h.steps ?? 0), 0);
  const walks = rests.filter((r) => r.date >= monday && r.kind === 'marche').length;

  const markers: { label: string; value: number; target: number; text: string }[] = [
    { label: tr('Séances de musculation'), value: p.week.done, target: p.week.target, text: tr('{0} sur {1}', p.week.done, p.week.target) },
    ...(protein === null ? [] : [{ label: tr('Jours avec assez de protéines'), value: protein, target: 7, text: tr('{0} sur 7', protein) }]),
    steps ? { label: tr('Marche'), value: steps, target: 49000, text: tr('{0} pas', num(steps)) }
      : { label: tr('Jours de marche'), value: walks, target: 3, text: tr('{0} sur 3', walks) },
  ];
  const tooFast = change !== null && change < -MAX_LOSS;

  const save = () => {
    const w = parseNum(weight);
    const t = parseNum(waist);
    if (w === null && t === null) return notice(tr('Rien à enregistrer'), tr('Saisis un poids ou un tour de taille.'));
    if (w !== null && (w < 25 || w > 400)) return notice(tr('Poids non reconnu'), tr('Saisis un nombre entre 25 et 400.'));
    if (t !== null && (t < 40 || t > 250)) return notice(tr('Tour de taille non reconnu'), tr('Saisis un nombre entre 40 et 250.'));
    if (w !== null) logWeight(w);
    if (t !== null) logWaist(t);
    setWeight('');
    setWaist('');
  };

  return (
    <Page>
      <Txt v="title">{tr('Finesse en douceur')}</Txt>
      <Txt c="muted">{tr('La tendance compte, pas la balance du matin.')}</Txt>
      {delta !== null ? (
        <GlossCard>
          <Row style={{ alignItems: 'flex-start' }}>
            <Figure gloss value={signed(delta, 'kg')} label={tr('depuis le {0}', shortDate(trend[0].at))} />
            {waistDelta !== null ? <Figure gloss value={signed(waistDelta, 'cm')} label={tr('de tour de taille')} /> : null}
          </Row>
          <Txt c="onGlossMuted">
            {tooFast ? tr('Ça descend vite. On ralentit un peu ?')
              : strength && strength >= 0.98 ? tr('Ta force tient bon au {0}. C’est le signe que tu gardes ton muscle.', exerciseName(main!).toLowerCase())
              : tr('Une seule pesée ne veut rien dire. La courbe, si.')}
          </Txt>
        </GlossCard>
      ) : null}
      {tooFast ? (
        <Info icon="shield" color="danger" title={tr('Je veille sur toi')} text={tr('Tu perds plus de {0} % de ton poids par semaine. À ce rythme, on perd surtout du muscle et de l’énergie. Mange un peu plus, garde tes protéines, et parles-en à un médecin si ce n’est pas voulu.', MAX_LOSS)} />
      ) : null}
      {trend.length > 1 ? (
        <Card>
          <Txt v="heading">{tr('Ta tendance')}</Txt>
          <Curve
            line={trend.map((t) => ({ x: t.at, y: t.kg }))} dots={shown.map((w) => ({ x: dayTime(w.date), y: w.kg }))}
            label={tr('Tendance de {0} à {1}', kg(round1(trend[0].kg)), kg(round1(trend[trend.length - 1].kg)))}
          />
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="small" c="muted">{dayLabel(shown[0].date)}</Txt>
            <Txt v="label">{tr('Tendance du jour : {0}', kg(round1(trend[trend.length - 1].kg)))}</Txt>
          </Row>
          <Txt v="small" c="muted">{tr('Chaque point est une pesée. La ligne est ta vraie évolution.')}</Txt>
        </Card>
      ) : (
        <Info icon="trend" title={tr('Ta courbe se dessine avec le temps')} text={tr('{0} pour l’instant. Deux ou trois par semaine suffisent, le matin.', plural(weights.length, 'pesée'))} />
      )}
      <Card>
        <Txt v="heading">{tr('Tes repères de la semaine')}</Txt>
        {markers.map((m) => (
          <View key={m.label} style={{ gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="strong" style={{ flex: 1 }}>{m.label}</Txt>
              <Txt v="small" c="muted">{m.text}</Txt>
            </Row>
            <Meter ratio={m.value / m.target} label={m.label} />
          </View>
        ))}
        {goal || locked ? null : <Button kind="plain" label={tr('Choisir mon repère de protéines')} onPress={() => router.push('/protein')} />}
      </Card>
      <Card>
        <Txt v="heading">{tr('Ajouter une mesure')}</Txt>
        <Field label={tr('Poids (kg)')} keyboardType="decimal-pad" value={weight} onChangeText={setWeight} maxLength={6} />
        <Field label={tr('Tour de taille (cm)')} keyboardType="decimal-pad" value={waist} onChangeText={setWaist} maxLength={5} hint={tr('Au niveau du nombril, sans serrer.')} />
        <Button label={tr('Enregistrer')} onPress={save} />
      </Card>
      <Info
        icon="heart" title={tr('Pas de bonus pour un repas sauté')}
        text={tr('Rien ici ne rapporte de jetons. Si ton poids ou la nourriture prennent trop de place dans ta tête, parles-en à un médecin ou à quelqu’un de confiance. Tes mesures restent sur ce téléphone.')}
      />
    </Page>
  );
}
