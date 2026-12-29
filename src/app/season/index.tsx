import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { exerciseName, getExercise } from '@/data/catalog';
import { tr } from '@/i18n';
import { dayLabel, dayKey, kg, plural } from '@/lib/format';
import { seasonLocked, usePremium } from '@/lib/premium';
import { BLOCKS, blockAt, prescription, SEASON_WEEKS, seasonEnd, seasonRecap, seasonWeek, seasonWorkouts } from '@/lib/season';
import type { Season } from '@/lib/types';
import { bestOf } from '@/lib/workout';
import { endSeason, startSeason, startSeasonPlan, useStore } from '@/store/store';
import { begin } from '@/ui/begin';
import { Info } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import { useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, Empty, GlossCard, ListRow, Page, Row, Txt } from '@/ui/kit';
import { PremiumCard } from '@/ui/premium';
import { useColors } from '@/ui/theme';

/** Exercices sur lesquels une saison a du sens : plusieurs articulations, charge mesurable. */
const LIFTS = ['25', '43', '32', '91', '27'];

export default function SeasonScreen() {
  const c = useColors();
  const now = useNow(60000);
  const seasons = useStore((s) => s.seasons);
  const current = seasons.find((s) => !s.endedAt);
  const { locked } = usePremium();
  const past = seasons.filter((s) => s.endedAt);
  return (
    <Page>
      {current ? <Current s={current} index={seasons.indexOf(current) + 1} now={now} /> : seasonLocked(seasons.length, locked) ? (
        <PremiumCard title={tr('Prêt pour la suite ?')} text={tr('Ta première saison était offerte. Avec Premium, tu enchaînes les suivantes, en repartant de ta force d’aujourd’hui.')} />
      ) : <NewSeason first={!seasons.length} />}
      {past.length ? (
        <Card>
          <Txt v="heading">{tr('Tes saisons passées')}</Txt>
          {[...past].reverse().map((s) => (
            <ListRow
              key={s.id} title={exerciseName(s.exerciseId)} subtitle={tr('Commencée le {0}', dayLabel(dayKey(s.start)))}
              left={<Icon name="film" color={c.gold} />}
              onPress={() => router.push({ pathname: '/season/[id]', params: { id: s.id } })}
            />
          ))}
        </Card>
      ) : null}
    </Page>
  );
}

function NewSeason({ first }: { first: boolean }) {
  const workouts = useStore((s) => s.workouts);
  const known = [...new Set([
    ...LIFTS,
    ...workouts.slice(0, 20).flatMap((w) => w.exercises.map((e) => e.exerciseId)).filter((id) => getExercise(id)?.mode === 'reps'),
  ])].filter((id) => bestOf(workouts, id).e1rm > 0);
  const [picked, setPicked] = useState(known[0] ?? null);
  if (!picked)
    return (
      <Empty
        title={tr('Prépare ta première saison')}
        text={tr('Une saison dure 12 semaines autour d’un seul exercice. Fais une séance avec une charge notée : je saurai alors d’où tu pars.')}
        action={<Button label={tr('Démarrer une séance')} onPress={() => router.dismissTo('/')} />}
      />
    );
  const max = Math.round(bestOf(workouts, picked).e1rm * 2) / 2;
  return (
    <>
      <Txt v="title">{first ? tr('Ta première saison') : tr('Ta prochaine saison')}</Txt>
      <Txt c="muted">{tr('12 semaines, un seul grand objectif.')}</Txt>
      <Card>
        <Txt v="strong">{tr('Autour de quel exercice ?')}</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {known.slice(0, 8).map((id) => <Chip key={id} label={exerciseName(id)} on={id === picked} onPress={() => setPicked(id)} />)}
        </Row>
      </Card>
      <GlossCard>
        <Txt v="heading" c="onGloss">{tr('Tu pars d’environ {0}', kg(max))}</Txt>
        <Txt c="onGlossMuted">{tr('C’est ta charge maximale estimée d’après tes séances. Les charges de chaque semaine en découlent.')}</Txt>
      </GlossCard>
      <Card>
        {BLOCKS.map((b) => <ListRow key={b.from} title={b.name} subtitle={`${b.from === b.to ? tr('Semaine {0}', b.from) : tr('Semaines {0} à {1}', b.from, b.to)}. ${b.hint}`} />)}
      </Card>
      <Info icon="shield" title={tr('Avant de te lancer')} text={tr('Les semaines 9 à 12 sont lourdes. Si tu débutes ou si tu as une blessure, fais valider ta technique par un coach.')} />
      <Button label={tr('Commencer ma saison')} icon="flag" onPress={() => startSeasonPlan(picked, max)} />
    </>
  );
}

function Current({ s, index, now }: { s: Season; index: number; now: number }) {
  const c = useColors();
  const workouts = useStore((x) => x.workouts);
  const settings = useStore((x) => x.settings);
  const week = seasonWeek(s, now);
  const over = week > SEASON_WEEKS;
  const recap = seasonRecap(s, workouts, settings);
  const block = blockAt(Math.min(week, SEASON_WEEKS));
  const max = Math.max(s.startKg, bestOf(seasonWorkouts(s, workouts), s.exerciseId).e1rm);
  const p = prescription(Math.min(week, SEASON_WEEKS), max);
  const film = () => router.push({ pathname: '/season/[id]', params: { id: s.id } });
  return (
    <>
      <Txt v="title">{tr('Saison {0}', index)}</Txt>
      <Txt c="muted">{tr('{0}, jusqu’au {1}', exerciseName(s.exerciseId), dayLabel(dayKey(seasonEnd(s) - 3600000 * 12)))}</Txt>
      <GlossCard>
        <Txt v="title" c="onGloss">{over ? tr('Saison terminée') : tr('Semaine {0} sur {1}', week, SEASON_WEEKS)}</Txt>
        <Txt c="onGlossMuted">{over ? tr('Ton film est prêt.') : `${block.name}. ${block.hint}.`}</Txt>
      </GlossCard>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {recap.weeks.map((ok, i) => (
            <View
              key={i} accessible accessibilityLabel={tr('Semaine {0}{1}', i + 1, ok ? tr(', rythme tenu') : i + 1 === week ? tr(', en cours') : '')}
              style={{
                flexBasis: '14%', flexGrow: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                backgroundColor: ok ? c.goldFill : c.sunken, borderWidth: i + 1 === week ? 3 : 0, borderColor: c.accent,
              }}>
              <Txt v="strong" style={{ color: ok ? c.onGold : c.text }}>{i + 1}</Txt>
            </View>
          ))}
        </View>
        <Txt v="small" c="muted">{tr('En doré, les semaines où tu as tenu ton rythme.')}</Txt>
      </Card>
      <Card>
        {BLOCKS.map((b) => (
          <ListRow
            key={b.from} title={b.name} subtitle={b.from === b.to ? tr('Semaine {0}', b.from) : tr('Semaines {0} à {1}', b.from, b.to)}
            right={
              week > b.to ? <Icon name="check" color={c.accent} />
              : b === block && !over ? <Txt v="label" c="accent">{tr('En cours')}</Txt>
              : <Icon name="lock" size={18} color={c.muted} />
            }
          />
        ))}
      </Card>
      {over ? (
        <>
          <Button label={tr('Voir le film de ma saison')} icon="film" onPress={film} />
          <Button kind="plain" label={tr('Clore et choisir la suivante')} onPress={() => endSeason(s.id)} />
        </>
      ) : (
        <>
          <Button
            label={tr('Séance de la semaine : {0} × {1} à {2}', p.sets, p.reps, kg(p.kg))} icon="play"
            onPress={() => begin(() => startSeason(s, week))}
          />
          <Info icon="film" color="gold" title={tr('À la fin')} text={tr('Un film de ta saison : tes kilos, tes records, tes meilleurs moments. Déjà {0}.', plural(recap.sessions, 'séance'))} />
          {recap.sessions ? <Button kind="plain" label={tr('Voir où j’en suis')} onPress={film} /> : null}
          <Button
            kind="danger" label={tr('Arrêter cette saison')}
            onPress={async () => {
              if (await confirm(tr('Arrêter la saison ?'), tr('Tes séances sont conservées, et ton film reste visible.'), tr('Arrêter'), 'danger')) endSeason(s.id);
            }}
          />
        </>
      )}
    </>
  );
}
