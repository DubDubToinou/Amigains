import { router } from 'expo-router';
import { View } from 'react-native';

import { OBJECTIVES, PROGRAMS } from '@/data/programs';
import { MODE_NOTE } from '@/lib/daily';
import { dayKey, daysBetween, num, plural } from '@/lib/format';
import { REWARDS } from '@/lib/game';
import { HEALTH_SOURCE } from '@/lib/health';
import { newId } from '@/lib/id';
import { proteinToday } from '@/lib/food';
import { isPaused } from '@/lib/pause';
import { FREE_ROUTINES, routinesFull, usePremium } from '@/lib/premium';
import { SEASON_WEEKS, seasonWeek } from '@/lib/season';
import { dueSupplements } from '@/lib/supplements';
import { weekDays } from '@/lib/workout';
import { startEmpty, startProgram, startRoutine, useStore } from '@/store/store';
import { WeekBar } from '@/ui/barbell';
import { begin } from '@/ui/begin';
import { Disc } from '@/ui/blocks';
import { QuestList, Wallet } from '@/ui/game';
import { useDayPlan, useNow, useProgress } from '@/ui/hooks';
import { Button, Card, GlossCard, IconButton, ListRow, Page, Row, Txt } from '@/ui/kit';
import { openPremium } from '@/ui/premium';
import { useColors } from '@/ui/theme';

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export default function Home() {
  const c = useColors();
  const { locked } = usePremium();
  const now = useNow(60000);
  const p = useProgress();
  const plan = useDayPlan();
  const active = useStore((s) => s.active);
  const workouts = useStore((s) => s.workouts);
  const routines = useStore((s) => s.routines);
  const objective = useStore((s) => s.settings.objective);
  const days = weekDays(workouts, now);
  const left = p.week.target - p.week.done;
  const today = dayKey(now);
  const pauses = useStore((s) => s.pauses);
  const checks = useStore((s) => s.checks);
  const meals = useStore((s) => s.meals);
  const food = useStore((s) => s.food);
  const supplements = useStore((s) => s.supplements);
  const intakes = useStore((s) => s.intakes);
  const season = useStore((s) => s.seasons).find((x) => !x.endedAt);
  const paused = isPaused(pauses, today);
  const away = workouts[0] ? daysBetween(dayKey(workouts[0].startedAt), today) : 0;
  const comeback = !paused && !active && away >= REWARDS.comebackDays;
  const eaten = proteinToday(meals, today);
  const due = dueSupplements(supplements, intakes, today);
  const trained = away === 0 && workouts.length > 0;
  const week = season ? seasonWeek(season, now) : 0;

  return (
    <Page top>
      <Row style={{ justifyContent: 'space-between' }}>
        <Wallet streak={p.streak} coins={p.coins} level={p.level} />
        <IconButton icon="profile" size={28} label="Mon profil" onPress={() => router.push('/profile')} />
      </Row>

      <GlossCard>
        <Txt v="title" c="onGloss">Ta semaine</Txt>
        <WeekBar onGloss done={p.week.done} target={p.week.target} />
        <Txt v="heading" c="onGloss">
          {paused ? `En pause, ton streak de ${plural(p.streak, 'semaine')} t’attend` : left > 0
            ? `Encore ${plural(left, 'séance')} pour ${p.streak ? 'garder ton streak' : 'lancer ton streak'}`
            : `Semaine chargée, streak de ${plural(p.streak, 'semaine')}`}
        </Txt>
        <Row style={{ justifyContent: 'space-between' }}>
          {DAYS.map((d, i) => (
            <View
              key={i} accessible accessibilityLabel={`${DAY_NAMES[i]}, ${days[i] ? 'entraînement fait' : 'pas de séance'}`}
              style={{
                width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
                backgroundColor: days[i] ? c.goldFill : 'transparent', borderWidth: days[i] ? 0 : 1, borderColor: c.glossLine,
              }}>
              <Txt v="label" style={{ color: days[i] ? c.onGold : c.onGlossMuted }}>{d}</Txt>
            </View>
          ))}
        </Row>
      </GlossCard>

      {active ? (
        <Button label={`Reprendre : ${active.title}`} icon="play" onPress={() => router.push('/session')} />
      ) : (
        <Button label="Démarrer une séance libre" icon="play" onPress={() => begin(startEmpty)} />
      )}

      {paused || comeback || season ? (
        <Card style={{ paddingVertical: 8, gap: 4 }}>
          {paused ? <ListRow title="Pause protégée" subtitle="Toucher pour reprendre" left={<Disc icon="pause" />} onPress={() => router.push('/pause')} /> : null}
          {comeback ? (
            <ListRow title="Content de te revoir" subtitle={`Une séance courte t’attend, avec ${REWARDS.coins.comeback} jetons`} left={<Disc icon="heart" />} onPress={() => router.push('/comeback')} />
          ) : null}
          {season ? (
            <ListRow title="Ma saison" subtitle={week > SEASON_WEEKS ? 'Terminée, ton film est prêt' : `Semaine ${week} sur ${SEASON_WEEKS}`} left={<Disc icon="flag" />} onPress={() => router.push('/season')} />
          ) : null}
        </Card>
      ) : null}

      {locked ? (
        <Card style={{ paddingVertical: 8 }}>
          <ListRow
            title="Mon quotidien" subtitle="Bilan du matin, repas, météo du corps, soirée" left={<Disc icon="lock" />}
            right={<Txt v="label" c="gold">Premium</Txt>} onPress={openPremium}
          />
        </Card>
      ) : <Card>
        <Txt v="heading">Mon quotidien</Txt>
        <ListRow title="Mon matin" subtitle="Où tu en es et l’objectif du jour" left={<Disc icon="bulb" />} onPress={() => router.push('/morning')} />
        <ListRow
          title="Mes repas" left={<Disc icon="meal" />} onPress={() => router.push('/meals')}
          subtitle={food.proteinGoal ? `${num(eaten)} g de protéines sur ${num(food.proteinGoal)}` : 'Tes protéines, sans prise de tête'}
        />
        <ListRow
          title="Mes compléments" left={<Disc icon="pill" />} onPress={() => router.push('/supplements')}
          subtitle={!supplements.length ? 'Tu choisis, je te rappelle' : due.length ? `Encore ${plural(due.length, 'prise')} aujourd’hui` : 'Tout est pris aujourd’hui'}
        />
        <ListRow
          title="Météo du corps" left={<Disc icon="heart" />} onPress={() => router.push('/check')}
          subtitle={checks.some((x) => x.date === today) ? 'Répondu aujourd’hui' : 'Nuit, énergie, courbatures'}
        />
        {trained ? null : <ListRow title="Jour de repos" subtitle="Marcher, s’étirer ou dormir compte aussi" left={<Disc icon="walk" />} onPress={() => router.push('/rest-day')} />}
        <ListRow title="Ma soirée" subtitle="Sept minutes pour bien récupérer" left={<Disc icon="moon" />} onPress={() => router.push('/evening')} />
        {HEALTH_SOURCE ? <ListRow title="Ma montre" subtitle="Sommeil, pas et cœur, sans rien noter" left={<Disc icon="timer" />} onPress={() => router.push('/health')} /> : null}
      </Card>}

      <QuestList title="Défis du jour" note={MODE_NOTE[plan.mode]} quests={p.quests.filter((q) => q.period === 'day')} />

      <Card>
        <Txt v="heading">Mes programmes</Txt>
        {routines.map((r) => (
          <ListRow
            key={r.id} title={r.name} subtitle={plural(r.exercises.length, 'exercice')}
            onPress={() => router.push({ pathname: '/routine/[id]', params: { id: r.id } })}
            right={
              <Button
                kind="plain" label="Lancer" disabled={!r.exercises.length} style={{ minHeight: 40, paddingVertical: 6 }}
                onPress={() => begin(() => startRoutine(r))}
              />
            }
          />
        ))}
        {routines.length ? null : <Txt c="muted">Compose ta propre séance et relance-la quand tu veux.</Txt>}
        {routinesFull(routines.length, locked) ? (
          <>
            <Txt v="small" c="muted">Tu as tes {FREE_ROUTINES} programmes gratuits. Supprimes-en un pour le remplacer, ou passe à l’illimité.</Txt>
            <Button kind="plain" label="Programmes illimités avec Premium" icon="star" onPress={openPremium} />
          </>
        ) : (
          <Button
            kind="plain" label="Créer un programme" icon="plus"
            onPress={() => router.push({ pathname: '/routine/[id]', params: { id: newId() } })}
          />
        )}
      </Card>

      <Card>
        <Txt v="heading">Programmes proposés</Txt>
        <Txt v="small" c="muted">Réglés pour « {OBJECTIVES[objective].label} » : {OBJECTIVES[objective].hint}.</Txt>
        {PROGRAMS.map((prog) => (
          <ListRow
            key={prog.id} title={prog.name}
            subtitle={`${prog.description} ${plural(prog.exerciseIds.length, 'exercice')}.`}
            onPress={() => begin(() => startProgram(prog))}
          />
        ))}
      </Card>
    </Page>
  );
}
