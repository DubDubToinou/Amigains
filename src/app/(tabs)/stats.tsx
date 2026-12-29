import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { exerciseInline, exerciseName, ZONES, type Zone } from '@/data/catalog';
import { tr } from '@/i18n';
import { ago, duration, num, percent, plural, shortDate, volumeLabel } from '@/lib/format';
import { findPlateaus } from '@/lib/plateau';
import { allowedPeriod, usePremium } from '@/lib/premium';
import { byZone, calendar, missingZones, split, topExercises, totals, type Period } from '@/lib/stats';
import { weeklyVolume } from '@/lib/workout';
import { useStore } from '@/store/store';
import { Disc } from '@/ui/blocks';
import { BrandBar } from '@/ui/brand';
import { BodyMap, Scale } from '@/ui/body';
import { Bars } from '@/ui/charts';
import { useFeature, useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Empty, GlossCard, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { bestLabel } from '@/ui/labels';
import { PeriodPicker } from '@/ui/premium';
import { heatColor, useColors } from '@/ui/theme';

/** Écart avec la période précédente, en toutes lettres plutôt qu'en couleur. */
function trend(now: number, before: number | undefined) {
  if (before === undefined) return null;
  if (!before) return now ? tr('rien avant') : null;
  const pct = Math.round(((now - before) / before) * 100);
  return pct === 0 ? tr('stable') : `${pct > 0 ? '+' : '−'}${percent(Math.abs(pct))}`;
}

const openZone = (zone: Zone, period: Period) => router.push({ pathname: '/zone/[id]', params: { id: zone, period } });
const WEEKS = 16;

export default function Stats() {
  const c = useColors();
  const now = useNow(60000);
  const p = useProgress();
  const withAnalyses = useFeature('analyses');
  const withSlim = useFeature('slim');
  const withPhotos = useFeature('photos');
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
        <BrandBar />
        <Txt v="title">{tr('Statistiques')}</Txt>
        <Empty
          title={tr('Rien à mesurer pour l’instant')}
          text={tr('Termine une séance : tes totaux, les zones travaillées et tes records s’afficheront ici.')}
          action={<Button label={tr('Choisir un programme')} onPress={() => router.push('/')} />}
        />
      </Page>
    );

  const figures: [string, string, string | null][] = [
    [num(t.sessions), t.sessions >= 2 ? tr('Séances') : tr('Séance'), trend(t.sessions, before?.sessions)],
    [t.minutes ? duration(t.minutes * 60000) : tr('0 min'), tr('Entraînement'), trend(t.minutes, before?.minutes)],
    [volumeLabel(t.volume), tr('Soulevés'), trend(t.volume, before?.volume)],
    [num(t.sets), t.sets >= 2 ? tr('Séries') : tr('Série'), trend(t.sets, before?.sets)],
    [num(t.reps), t.reps >= 2 ? tr('Répétitions') : tr('Répétition'), trend(t.reps, before?.reps)],
    [t.sessions ? duration((t.minutes / t.sessions) * 60000) : '–', tr('Par séance'),
      before && before.sessions && t.sessions ? trend(t.minutes / t.sessions, before.minutes / before.sessions) : null],
  ];

  return (
    <Page top>
      <BrandBar />
      <Txt v="title">{tr('Statistiques')}</Txt>
      <PeriodPicker value={period} onChange={setPeriod} />

      <GlossCard>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 }}>
          {figures.map(([value, label, delta]) => (
            <View key={label} style={{ width: '33.3%', paddingRight: 4 }}>
              <Txt v="title" c="onGloss" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 24, lineHeight: 29 }}>{value}</Txt>
              <Txt v="small" c="onGlossMuted">{label}</Txt>
              {delta ? <Txt v="label" c="onGloss">{delta}</Txt> : null}
            </View>
          ))}
        </View>
        {before ? <Txt v="small" c="onGlossMuted">{tr('Écarts par rapport à la période précédente de même durée.')}</Txt> : null}
      </GlossCard>

      <Card>
        <Txt v="heading">{tr('Zones travaillées')}</Txt>
        <BodyMap sets={Object.fromEntries(zones.map((z) => [z.zone, z.sets]))} onPress={(z) => openZone(z, period)} />
        {zones.map((z) => (
          <Pressable
            key={z.zone} accessibilityRole="button" accessibilityHint={tr('Ouvre le détail de la zone')}
            onPress={() => openZone(z.zone, period)} style={({ pressed }) => ({ gap: 6, opacity: pressed ? 0.6 : 1 })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt v="strong" style={{ flex: 1 }}>{ZONES[z.zone]}</Txt>
              <Txt v="small" c="muted">{plural(z.sets, 'série')}, {percent(Math.round(z.share * 100))}</Txt>
            </Row>
            <Meter ratio={z.sets / zones[0].sets} label={ZONES[z.zone]} />
            <Txt v="small" c="muted">{tr('Dernière fois {0}', ago(z.lastAt, now))}</Txt>
          </Pressable>
        ))}
        {missing.length ? (
          <Txt c="muted">{tr('Pas travaillé sur la période : {0}.', missing.map((z) => ZONES[z].toLowerCase()).join(', '))}</Txt>
        ) : null}
      </Card>

      <Card>
        <Txt v="heading">{tr('Régularité')}</Txt>
        <Txt v="small" c="muted">
          {tr('Streak : {0}. Record : {1}. {2} dernières semaines, lundi en haut.', plural(p.streak, 'semaine'), plural(p.bestStreak, 'semaine'), WEEKS)}
        </Txt>
        <View
          accessible accessibilityLabel={tr('{0} d’entraînement en {1} semaines', plural(days.flat().filter((d) => d).length, 'jour'), WEEKS)}
          style={{ flexDirection: 'row', gap: 4 }}>
          {days.map((col, i) => (
            <View key={i} style={{ flex: 1, gap: 4 }}>
              {col.map((d, j) => (
                <View
                  key={j}
                  style={{ aspectRatio: 1, borderRadius: 4, backgroundColor: d === null ? 'transparent' : heatColor(c, d / maxDay) }}
                />
              ))}
            </View>
          ))}
        </View>
        <Scale low={tr('Repos')} high={tr('Grosse séance')} />
      </Card>

      <Card>
        <Bars
          title={tr('Volume par semaine')}
          data={weeks.map((w) => ({
            key: String(w.start), value: w.volume, label: shortDate(w.start),
            detail: tr('Semaine du {0} : {1}', shortDate(w.start), volumeLabel(w.volume)),
          }))}
        />
      </Card>

      {top.length ? (
        <Card>
          <Txt v="heading">{tr('Exercices les plus pratiqués')}</Txt>
          {top.map((e) => (
            <ListRow
              key={e.exerciseId} title={exerciseName(e.exerciseId)} subtitle={tr('{0}, meilleure : {1}', plural(e.sets, 'série'), bestLabel(e.best))}
              onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e.exerciseId } })}
            />
          ))}
        </Card>
      ) : null}

      {plateaus.length || withAnalyses || withSlim || withPhotos ? (
        <Card>
          {plateaus.map((x) => (
            <ListRow
              key={x.exerciseId} title={tr('Tu cales au {0}', exerciseInline(x.exerciseId))} subtitle={tr('Trois façons d’en sortir')} left={<Disc icon="trend" />}
              onPress={() => router.push({ pathname: '/plateau/[id]', params: { id: x.exerciseId } })}
            />
          ))}
          {withAnalyses ? <ListRow title={tr('Ce qui te réussit')} subtitle={tr('Sommeil, horaires, repos et force')} left={<Disc icon="bulb" />} right={locked ? <Txt v="label" c="gold">Premium</Txt> : undefined} onPress={() => router.push('/insights')} /> : null}
          {withPhotos ? <ListRow title={tr('Mes photos')} subtitle={tr('Photo du mois, avant et après')} left={<Disc icon="image" />} onPress={() => router.push('/photos')} /> : null}
          {withSlim ? <ListRow title={tr('Finesse en douceur')} subtitle={tr('La tendance, pas la balance du matin')} left={<Disc icon="heart" />} onPress={() => router.push('/slim')} /> : null}
        </Card>
      ) : null}

      <Button kind="plain" label={tr('Historique des séances')} onPress={() => router.push('/history')} />
    </Page>
  );
}
