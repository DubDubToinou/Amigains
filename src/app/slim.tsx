import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { MAX_LOSS, proteinToday, weeklyChange, weightTrend } from '@/lib/food';
import { addDays, dateLabel, dayKey, dayLabel, dayTime, kg, num, parseNum, plural } from '@/lib/format';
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
    { label: 'Séances de musculation', value: p.week.done, target: p.week.target, text: `${p.week.done} sur ${p.week.target}` },
    ...(protein === null ? [] : [{ label: 'Jours avec assez de protéines', value: protein, target: 7, text: `${protein} sur 7` }]),
    steps ? { label: 'Marche', value: steps, target: 49000, text: `${num(steps)} pas` }
      : { label: 'Jours de marche', value: walks, target: 3, text: `${walks} sur 3` },
  ];
  const tooFast = change !== null && change < -MAX_LOSS;

  const save = () => {
    const w = parseNum(weight);
    const t = parseNum(waist);
    if (w === null && t === null) return notice('Rien à enregistrer', 'Saisis un poids ou un tour de taille.');
    if (w !== null && (w < 25 || w > 400)) return notice('Poids non reconnu', 'Saisis un nombre entre 25 et 400.');
    if (t !== null && (t < 40 || t > 250)) return notice('Tour de taille non reconnu', 'Saisis un nombre entre 40 et 250.');
    if (w !== null) logWeight(w);
    if (t !== null) logWaist(t);
    setWeight('');
    setWaist('');
  };

  return (
    <Page>
      <Txt v="title">Finesse en douceur</Txt>
      <Txt c="muted">La tendance compte, pas la balance du matin.</Txt>
      {delta !== null ? (
        <GlossCard>
          <Row style={{ alignItems: 'flex-start' }}>
            <Figure gloss value={signed(delta, 'kg')} label={`depuis le ${dateLabel(trend[0].at).slice(5)}`} />
            {waistDelta !== null ? <Figure gloss value={signed(waistDelta, 'cm')} label="de tour de taille" /> : null}
          </Row>
          <Txt c="onGlossMuted">
            {tooFast ? 'Ça descend vite. On ralentit un peu ?'
              : strength && strength >= 0.98 ? `Ta force tient bon au ${exerciseName(main!).toLowerCase()}. C’est le signe que tu gardes ton muscle.`
              : 'Une seule pesée ne veut rien dire. La courbe, si.'}
          </Txt>
        </GlossCard>
      ) : null}
      {tooFast ? (
        <Info icon="shield" color="danger" title="Je veille sur toi" text={`Tu perds plus de ${MAX_LOSS} % de ton poids par semaine. À ce rythme, on perd surtout du muscle et de l’énergie. Mange un peu plus, garde tes protéines, et parles-en à un médecin si ce n’est pas voulu.`} />
      ) : null}
      {trend.length > 1 ? (
        <Card>
          <Txt v="heading">Ta tendance</Txt>
          <Curve
            line={trend.map((t) => ({ x: t.at, y: t.kg }))} dots={shown.map((w) => ({ x: dayTime(w.date), y: w.kg }))}
            label={`Tendance de ${kg(round1(trend[0].kg))} à ${kg(round1(trend[trend.length - 1].kg))}`}
          />
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="small" c="muted">{dayLabel(shown[0].date)}</Txt>
            <Txt v="label">Tendance du jour : {kg(round1(trend[trend.length - 1].kg))}</Txt>
          </Row>
          <Txt v="small" c="muted">Chaque point est une pesée. La ligne est ta vraie évolution.</Txt>
        </Card>
      ) : (
        <Info icon="trend" title="Ta courbe se dessine avec le temps" text={`${plural(weights.length, 'pesée')} pour l’instant. Deux ou trois par semaine suffisent, le matin.`} />
      )}
      <Card>
        <Txt v="heading">Tes repères de la semaine</Txt>
        {markers.map((m) => (
          <View key={m.label} style={{ gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="strong" style={{ flex: 1 }}>{m.label}</Txt>
              <Txt v="small" c="muted">{m.text}</Txt>
            </Row>
            <Meter ratio={m.value / m.target} label={m.label} />
          </View>
        ))}
        {goal || locked ? null : <Button kind="plain" label="Choisir mon repère de protéines" onPress={() => router.push('/protein')} />}
      </Card>
      <Card>
        <Txt v="heading">Ajouter une mesure</Txt>
        <Field label="Poids (kg)" keyboardType="decimal-pad" value={weight} onChangeText={setWeight} maxLength={6} />
        <Field label="Tour de taille (cm)" keyboardType="decimal-pad" value={waist} onChangeText={setWaist} maxLength={5} hint="Au niveau du nombril, sans serrer." />
        <Button label="Enregistrer" onPress={save} />
      </Card>
      <Info
        icon="heart" title="Pas de bonus pour un repas sauté"
        text="Rien ici ne rapporte de jetons. Si ton poids ou la nourriture prennent trop de place dans ta tête, parles-en à un médecin ou à quelqu’un de confiance. Tes mesures restent sur ce téléphone."
      />
    </Page>
  );
}
