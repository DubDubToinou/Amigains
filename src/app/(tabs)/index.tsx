import { router } from 'expo-router';
import { View } from 'react-native';

import { OBJECTIVES, PROGRAMS } from '@/data/programs';
import { savedName, tr } from '@/i18n';
import { MODE_NOTE } from '@/lib/daily';
import { dayKey, daysBetween, num, plural } from '@/lib/format';
import { REWARDS } from '@/lib/game';
import { HEALTH_SOURCE } from '@/lib/health';
import { newId } from '@/lib/id';
import { proteinToday } from '@/lib/food';
import { isPaused } from '@/lib/pause';
import { FREE_ROUTINES, programLocked, routinesFull, usePremium } from '@/lib/premium';
import { SEASON_WEEKS, seasonWeek } from '@/lib/season';
import { dueSupplements } from '@/lib/supplements';
import { weekDays } from '@/lib/workout';
import { startEmpty, startProgram, startRoutine, useStore } from '@/store/store';
import { WeekBar } from '@/ui/barbell';
import { BrandBar } from '@/ui/brand';
import { begin } from '@/ui/begin';
import { Disc } from '@/ui/blocks';
import { QuestList, Wallet } from '@/ui/game';
import { useDayPlan, useFeature, useNow, useProgress } from '@/ui/hooks';
import { Button, Card, GlossCard, ListRow, Page, Row, Txt } from '@/ui/kit';
import { openPremium } from '@/ui/premium';
import { ProfileButton } from '@/ui/social';
import { useColors } from '@/ui/theme';

const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export default function Home() {
  const c = useColors();
  const { locked } = usePremium();
  const reserved = locked ? <Txt v="label" c="gold">Premium</Txt> : undefined;
  const withMeals = useFeature('meals');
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
      <BrandBar>
        <Wallet streak={p.streak} coins={p.coins} level={p.level} />
        <ProfileButton />
      </BrandBar>

      <GlossCard>
        <Txt v="title" c="onGloss">{tr('Ta semaine')}</Txt>
        <WeekBar onGloss done={p.week.done} target={p.week.target} />
        <Txt v="heading" c="onGloss">
          {paused ? tr('En pause, ton streak de {0} t’attend', plural(p.streak, 'semaine')) : left > 0
            ? tr('Encore {0} pour {1}', plural(left, 'séance'), p.streak ? tr('garder ton streak') : tr('lancer ton streak'))
            : tr('Semaine chargée, streak de {0}', plural(p.streak, 'semaine'))}
        </Txt>
        <Row style={{ justifyContent: 'space-between' }}>
          {tr('L M M J V S D').split(' ').map((d, i) => (
            <View
              key={i} accessible accessibilityLabel={`${DAY_NAMES[i]}, ${days[i] ? tr('entraînement fait') : tr('pas de séance')}`}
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
        <Button label={tr('Reprendre : {0}', savedName(active.title))} icon="play" onPress={() => router.push('/session')} />
      ) : (
        <Button label={tr('Démarrer une séance libre')} icon="play" onPress={() => begin(startEmpty)} />
      )}

      {paused || comeback || season ? (
        <Card style={{ paddingVertical: 8, gap: 4 }}>
          {paused ? <ListRow title={tr('Pause protégée')} subtitle={tr('Toucher pour reprendre')} left={<Disc icon="pause" />} onPress={() => router.push('/pause')} /> : null}
          {comeback ? (
            <ListRow title={tr('Content de te revoir')} subtitle={tr('Une séance courte t’attend, avec {0} jetons', REWARDS.coins.comeback)} left={<Disc icon="heart" />} onPress={() => router.push('/comeback')} />
          ) : null}
          {season ? (
            <ListRow title={tr('Ma saison')} subtitle={week > SEASON_WEEKS ? tr('Terminée, ton film est prêt') : tr('Semaine {0} sur {1}', week, SEASON_WEEKS)} left={<Disc icon="flag" />} onPress={() => router.push('/season')} />
          ) : null}
        </Card>
      ) : null}

      <Card>
        <Txt v="heading">{tr('Mon quotidien')}</Txt>
        <ListRow title={tr('Mon matin')} subtitle={tr('Où tu en es et l’objectif du jour')} left={<Disc icon="bulb" />} onPress={() => router.push('/morning')} />
        {withMeals ? (
          <ListRow
            title={tr('Mes repas')} left={<Disc icon="meal" />} onPress={() => router.push('/meals')}
            subtitle={food.proteinGoal ? tr('{0} g de protéines sur {1}', num(eaten), num(food.proteinGoal)) : tr('Tes protéines, sans prise de tête')}
          />
        ) : null}
        <ListRow
          title={tr('Mes compléments')} left={<Disc icon="pill" />} onPress={() => router.push('/supplements')}
          subtitle={!supplements.length ? tr('Tu choisis, je te rappelle') : due.length ? tr('Encore {0} aujourd’hui', plural(due.length, 'prise')) : tr('Tout est pris aujourd’hui')}
        />
        <ListRow
          title={tr('Météo du corps')} left={<Disc icon="heart" />} onPress={() => router.push('/check')}
          subtitle={checks.some((x) => x.date === today) ? tr('Répondu aujourd’hui') : tr('Nuit, énergie, courbatures')}
        />
        {trained ? null : <ListRow title={tr('Jour de repos')} subtitle={tr('Marcher, s’étirer ou dormir compte aussi')} left={<Disc icon="walk" />} right={reserved} onPress={() => router.push('/rest-day')} />}
        <ListRow title={tr('Ma soirée')} subtitle={tr('Sept minutes pour bien récupérer')} left={<Disc icon="moon" />} right={reserved} onPress={() => router.push('/evening')} />
        {HEALTH_SOURCE ? <ListRow title={tr('Ma montre')} subtitle={tr('Sommeil, pas et cœur, sans rien noter')} left={<Disc icon="timer" />} right={reserved} onPress={() => router.push('/health')} /> : null}
      </Card>

      <QuestList title={tr('Défis du jour')} note={MODE_NOTE[plan.mode]} quests={p.quests.filter((q) => q.period === 'day')} />

      <Card>
        <Txt v="heading">{tr('Mes programmes')}</Txt>
        {routines.map((r) => (
          <ListRow
            key={r.id} title={savedName(r.name)} subtitle={plural(r.exercises.length, 'exercice')}
            onPress={() => router.push({ pathname: '/routine/[id]', params: { id: r.id } })}
            right={
              <Button
                kind="plain" label={tr('Lancer')} disabled={!r.exercises.length} style={{ minHeight: 40, paddingVertical: 6 }}
                onPress={() => begin(() => startRoutine(r))}
              />
            }
          />
        ))}
        {routines.length ? null : <Txt c="muted">{tr('Compose ta propre séance et relance-la quand tu veux.')}</Txt>}
        {routinesFull(routines.length, locked) ? (
          <>
            <Txt v="small" c="muted">{tr('Tu as tes {0} programmes gratuits. Supprimes-en un pour le remplacer, ou passe à l’illimité.', FREE_ROUTINES)}</Txt>
            <Button kind="plain" label={tr('Programmes illimités avec Premium')} icon="star" onPress={openPremium} />
          </>
        ) : (
          <Button
            kind="plain" label={tr('Créer un programme')} icon="plus"
            onPress={() => router.push({ pathname: '/routine/[id]', params: { id: newId() } })}
          />
        )}
      </Card>

      <Card>
        <Txt v="heading">{tr('Programmes proposés')}</Txt>
        <Txt v="small" c="muted">{tr('Réglés pour « {0} » : {1}.', OBJECTIVES[objective].label, OBJECTIVES[objective].hint)}</Txt>
        {[...PROGRAMS].sort((a, b) => Number(programLocked(a.id, locked)) - Number(programLocked(b.id, locked))).map((prog) => (
          <ListRow
            key={prog.id} title={savedName(prog.name)}
            subtitle={`${tr(prog.description)} ${plural(prog.exerciseIds.length, 'exercice')}.`}
            right={programLocked(prog.id, locked) ? reserved : undefined}
            onPress={() => (programLocked(prog.id, locked) ? openPremium() : begin(() => startProgram(prog)))}
          />
        ))}
      </Card>
    </Page>
  );
}
