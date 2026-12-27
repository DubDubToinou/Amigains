import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { exerciseName, getExercise } from '@/data/catalog';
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
        <PremiumCard title="Prêt pour la suite ?" text="Ta première saison était offerte. Avec Premium, tu enchaînes les suivantes, en repartant de ta force d’aujourd’hui." />
      ) : <NewSeason first={!seasons.length} />}
      {past.length ? (
        <Card>
          <Txt v="heading">Tes saisons passées</Txt>
          {[...past].reverse().map((s) => (
            <ListRow
              key={s.id} title={exerciseName(s.exerciseId)} subtitle={`Commencée le ${dayLabel(dayKey(s.start))}`}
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
        title="Prépare ta première saison"
        text="Une saison dure 12 semaines autour d’un seul exercice. Fais une séance avec une charge notée : je saurai alors d’où tu pars."
        action={<Button label="Démarrer une séance" onPress={() => router.dismissTo('/')} />}
      />
    );
  const max = Math.round(bestOf(workouts, picked).e1rm * 2) / 2;
  return (
    <>
      <Txt v="title">{first ? 'Ta première saison' : 'Ta prochaine saison'}</Txt>
      <Txt c="muted">12 semaines, un seul grand objectif.</Txt>
      <Card>
        <Txt v="strong">Autour de quel exercice ?</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {known.slice(0, 8).map((id) => <Chip key={id} label={exerciseName(id)} on={id === picked} onPress={() => setPicked(id)} />)}
        </Row>
      </Card>
      <GlossCard>
        <Txt v="heading" c="onGloss">Tu pars d’environ {kg(max)}</Txt>
        <Txt c="onGlossMuted">C’est ta charge maximale estimée d’après tes séances. Les charges de chaque semaine en découlent.</Txt>
      </GlossCard>
      <Card>
        {BLOCKS.map((b) => <ListRow key={b.from} title={b.name} subtitle={`${b.from === b.to ? `Semaine ${b.from}` : `Semaines ${b.from} à ${b.to}`}. ${b.hint}`} />)}
      </Card>
      <Info icon="shield" title="Avant de te lancer" text="Les semaines 9 à 12 sont lourdes. Si tu débutes ou si tu as une blessure, fais valider ta technique par un coach." />
      <Button label="Commencer ma saison" icon="flag" onPress={() => startSeasonPlan(picked, max)} />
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
      <Txt v="title">Saison {index}</Txt>
      <Txt c="muted">{exerciseName(s.exerciseId)}, jusqu’au {dayLabel(dayKey(seasonEnd(s) - 3600000 * 12))}</Txt>
      <GlossCard>
        <Txt v="title" c="onGloss">{over ? 'Saison terminée' : `Semaine ${week} sur ${SEASON_WEEKS}`}</Txt>
        <Txt c="onGlossMuted">{over ? 'Ton film est prêt.' : `${block.name}. ${block.hint}.`}</Txt>
      </GlossCard>
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {recap.weeks.map((ok, i) => (
            <View
              key={i} accessible accessibilityLabel={`Semaine ${i + 1}${ok ? ', rythme tenu' : i + 1 === week ? ', en cours' : ''}`}
              style={{
                flexBasis: '14%', flexGrow: 1, height: 44, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                backgroundColor: ok ? c.goldFill : c.sunken, borderWidth: i + 1 === week ? 3 : 0, borderColor: c.accent,
              }}>
              <Txt v="strong" style={{ color: ok ? c.onGold : c.text }}>{i + 1}</Txt>
            </View>
          ))}
        </View>
        <Txt v="small" c="muted">En doré, les semaines où tu as tenu ton rythme.</Txt>
      </Card>
      <Card>
        {BLOCKS.map((b) => (
          <ListRow
            key={b.from} title={b.name} subtitle={b.from === b.to ? `Semaine ${b.from}` : `Semaines ${b.from} à ${b.to}`}
            right={
              week > b.to ? <Icon name="check" color={c.accent} />
              : b === block && !over ? <Txt v="label" c="accent">En cours</Txt>
              : <Icon name="lock" size={18} color={c.muted} />
            }
          />
        ))}
      </Card>
      {over ? (
        <>
          <Button label="Voir le film de ma saison" icon="film" onPress={film} />
          <Button kind="plain" label="Clore et choisir la suivante" onPress={() => endSeason(s.id)} />
        </>
      ) : (
        <>
          <Button
            label={`Séance de la semaine : ${p.sets} × ${p.reps} à ${kg(p.kg)}`} icon="play"
            onPress={() => begin(() => startSeason(s, week))}
          />
          <Info icon="film" color="gold" title="À la fin" text={`Un film de ta saison : tes kilos, tes records, tes meilleurs moments. Déjà ${plural(recap.sessions, 'séance')}.`} />
          {recap.sessions ? <Button kind="plain" label="Voir où j’en suis" onPress={film} /> : null}
          <Button
            kind="danger" label="Arrêter cette saison"
            onPress={async () => {
              if (await confirm('Arrêter la saison ?', 'Tes séances sont conservées, et ton film reste visible.', 'Arrêter')) endSeason(s.id);
            }}
          />
        </>
      )}
    </>
  );
}
