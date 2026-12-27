import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { exerciseName, ZONES, type Zone } from '@/data/catalog';
import { ago, dateLabel, duration, num, plural, volumeLabel } from '@/lib/format';
import { findPlateaus } from '@/lib/plateau';
import { allowedPeriod, usePremium } from '@/lib/premium';
import { byZone, calendar, missingZones, split, topExercises, totals, type Period } from '@/lib/stats';
import { weeklyVolume } from '@/lib/workout';
import { useStore } from '@/store/store';
import { Disc } from '@/ui/blocks';
import { BodyMap, Scale } from '@/ui/body';
import { Bars } from '@/ui/charts';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Empty, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { bestLabel } from '@/ui/labels';
import { PeriodPicker } from '@/ui/premium';
import { heatColor, useColors } from '@/ui/theme';

/** Écart avec la période précédente, en toutes lettres plutôt qu'en couleur. */
function trend(now: number, before: number | undefined) {
  if (before === undefined) return null;
  if (!before) return now ? 'rien avant' : null;
  const pct = Math.round(((now - before) / before) * 100);
  return pct === 0 ? 'stable' : `${pct > 0 ? '+' : '−'}${num(Math.abs(pct))} %`;
}

const openZone = (zone: Zone, period: Period) => router.push({ pathname: '/zone/[id]', params: { id: zone, period } });
const WEEKS = 16;

export default function Stats() {
  const c = useColors();
  const now = useNow(60000);
  const p = useProgress();
  const workouts = useStore((s) => s.workouts);
  const [picked, setPeriod] = useState<Period>('month');
  const { locked } = usePremium();
  const period = allowedPeriod(picked, locked);

  const { t, before, zones, missing, top } = useMemo(() => {
    const { current, previous } = split(workouts, period, now);
    const z = byZone(current);
    return {
      t: totals(current), before: previous && totals(previous), zones: z, missing: missingZones(z),
      top: topExercises(current).slice(0, 5),
    };
  }, [workouts, period, now]);
  const days = useMemo(() => calendar(workouts, WEEKS, now), [workouts, now]);
  const weeks = useMemo(() => weeklyVolume(workouts, 8, now), [workouts, now]);
  const plateaus = useMemo(() => findPlateaus(workouts, now), [workouts, now]);
  const maxDay = Math.max(1, ...days.flat().map((d) => d ?? 0));

  if (!workouts.length)
    return (
      <Page top>
        <Txt v="title">Statistiques</Txt>
        <Empty
          title="Rien à mesurer pour l’instant"
          text="Tes totaux, les zones travaillées et tes records apparaissent après ta première séance."
          action={<Button label="Choisir un programme" onPress={() => router.push('/')} />}
        />
      </Page>
    );

  const figures: [string, string, string | null][] = [
    [num(t.sessions), t.sessions >= 2 ? 'Séances' : 'Séance', trend(t.sessions, before?.sessions)],
    [t.minutes ? duration(t.minutes * 60000) : '0 min', 'Entraînement', trend(t.minutes, before?.minutes)],
    [volumeLabel(t.volume), 'Soulevés', trend(t.volume, before?.volume)],
    [num(t.sets), t.sets >= 2 ? 'Séries' : 'Série', trend(t.sets, before?.sets)],
    [num(t.reps), t.reps >= 2 ? 'Répétitions' : 'Répétition', trend(t.reps, before?.reps)],
    [t.sessions ? duration((t.minutes / t.sessions) * 60000) : '–', 'Par séance',
      before && before.sessions && t.sessions ? trend(t.minutes / t.sessions, before.minutes / before.sessions) : null],
  ];

  return (
    <Page top>
      <Txt v="title">Statistiques</Txt>
      <PeriodPicker value={period} onChange={setPeriod} />

      <View style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 20 }}>
          {figures.map(([value, label, delta]) => (
            <View key={label} style={{ width: '33.3%', paddingRight: 4 }}>
              <Txt v="title" numberOfLines={1} adjustsFontSizeToFit>{value}</Txt>
              <Txt v="small" c="muted">{label}</Txt>
              {delta ? <Txt v="label">{delta}</Txt> : null}
            </View>
          ))}
        </View>
        {before ? <Txt v="small" c="muted">Écarts avec la période précédente.</Txt> : null}
      </View>

      <Card>
        <Txt v="heading">Zones travaillées</Txt>
        <BodyMap sets={Object.fromEntries(zones.map((z) => [z.zone, z.sets]))} onPress={(z) => openZone(z, period)} />
        {zones.map((z) => (
          <Pressable
            key={z.zone} accessibilityRole="button" accessibilityHint="Ouvre le détail de la zone"
            onPress={() => openZone(z.zone, period)} style={({ pressed }) => ({ gap: 6, opacity: pressed ? 0.6 : 1 })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="strong" style={{ flex: 1 }}>{ZONES[z.zone]}</Txt>
              <Txt v="small" c="muted">{plural(z.sets, 'série')}, {num(Math.round(z.share * 100))} %</Txt>
            </Row>
            <Meter ratio={z.sets / zones[0].sets} label={ZONES[z.zone]} />
            <Txt v="small" c="muted">Dernière fois {ago(z.lastAt, now)}</Txt>
          </Pressable>
        ))}
        {missing.length ? (
          <Txt c="muted">Pas travaillé sur la période : {missing.map((z) => ZONES[z].toLowerCase()).join(', ')}.</Txt>
        ) : null}
      </Card>

      <Card>
        <Txt v="heading">Régularité</Txt>
        <Txt v="small" c="muted">
          Streak : {plural(p.streak, 'semaine')}. Record : {plural(p.bestStreak, 'semaine')}. {WEEKS} dernières semaines, lundi en haut.
        </Txt>
        <View
          accessible accessibilityLabel={`${plural(days.flat().filter((d) => d).length, 'jour')} d’entraînement en ${WEEKS} semaines`}
          style={{ flexDirection: 'row', gap: 3 }}>
          {days.map((col, i) => (
            <View key={i} style={{ flex: 1, gap: 3 }}>
              {col.map((d, j) => (
                <View
                  key={j}
                  style={{ aspectRatio: 1, borderRadius: 2, backgroundColor: d === null ? 'transparent' : heatColor(c, d / maxDay) }}
                />
              ))}
            </View>
          ))}
        </View>
        <Scale low="Repos" high="Grosse séance" />
      </Card>

      <Card>
        <Bars
          title="Volume par semaine"
          data={weeks.map((w) => ({
            key: String(w.start), value: w.volume, label: dateLabel(w.start).slice(5),
            detail: `Semaine du ${dateLabel(w.start).slice(5)} : ${volumeLabel(w.volume)}`,
          }))}
        />
      </Card>

      {top.length ? (
        <Card>
          <Txt v="heading">Exercices les plus pratiqués</Txt>
          {top.map((e) => (
            <ListRow
              key={e.exerciseId} title={exerciseName(e.exerciseId)} subtitle={`${plural(e.sets, 'série')}, meilleure : ${bestLabel(e.best)}`}
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })}
            />
          ))}
        </Card>
      ) : null}

      <Card>
        {plateaus.map((x) => (
          <ListRow
            key={x.exerciseId} title={`${exerciseName(x.exerciseId)} : pas de progrès récent`} subtitle="Trois ajustements à essayer" left={<Disc icon="trend" />}
            onPress={() => router.push({ pathname: '/plateau/[id]', params: { id: x.exerciseId } })}
          />
        ))}
        <ListRow title="Mes habitudes" subtitle="Sommeil, horaires, repos et force" left={<Disc icon="bulb" />} onPress={() => router.push('/insights')} />
        <ListRow title="Mes photos" subtitle="Photo du mois, avant et après" left={<Disc icon="image" />} onPress={() => router.push('/photos')} />
        <ListRow title="Finesse" subtitle="Tendance du poids et du tour de taille" left={<Disc icon="heart" />} onPress={() => router.push('/slim')} />
      </Card>

      <Button kind="plain" label="Historique des séances" onPress={() => router.push('/history')} />
    </Page>
  );
}
