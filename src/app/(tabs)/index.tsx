import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

/** Première section sous l'aplat vert : pas de filet. */
const FIRST = { borderTopWidth: 0, paddingTop: 0 };

/** Le vert vif sur l'aplat profond, dans les deux thèmes. */
function HeroButton({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52, borderRadius: 6, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: c.onGlossAccent, opacity: pressed ? 0.8 : 1,
      })}>
      <Txt v="strong" style={{ color: '#0B120E', fontSize: 17, textAlign: 'center' }} numberOfLines={1}>{label}</Txt>
    </Pressable>
  );
}

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

export default function Home() {
  const c = useColors();
  const { locked } = usePremium();
  const focused = useIsFocused();
  const { top } = useSafeAreaInsets();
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
    <Page flush>
      {focused ? <StatusBar style="light" /> : null}
      <GlossCard style={{ paddingTop: top + 8, gap: 18 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Wallet gloss streak={p.streak} coins={p.coins} level={p.level} />
          <IconButton icon="profile" size={26} color={c.onGloss} label="Mon profil" onPress={() => router.push('/profile')} />
        </Row>
        <View>
          <Txt v="hero" c="onGloss">{p.week.done} sur {p.week.target}</Txt>
          <Txt c="onGlossMuted">
            {paused ? 'En pause. Ta régularité est conservée.' : left > 0
              ? `Encore ${plural(left, 'séance')} cette semaine${p.streak ? ' pour garder ton rythme' : ''}.`
              : `Objectif de la semaine atteint, ${plural(p.streak, 'semaine')} d’affilée.`}
          </Txt>
        </View>
        <WeekBar onGloss done={p.week.done} target={p.week.target} />
        <Row style={{ gap: 6 }}>
          {DAYS.map((d, i) => (
            <View
              key={i} accessible accessibilityLabel={`${DAY_NAMES[i]}, ${days[i] ? 'entraînement fait' : 'pas de séance'}`}
              style={{ flex: 1, gap: 6, alignItems: 'center' }}>
              <View style={{ width: '100%', height: 3, backgroundColor: days[i] ? c.onGlossAccent : c.glossLine }} />
              <Txt v="label" c={days[i] ? 'onGloss' : 'onGlossMuted'}>{d}</Txt>
            </View>
          ))}
        </Row>
        {active ? (
          <HeroButton label={`Reprendre : ${active.title}`} onPress={() => router.push('/session')} />
        ) : (
          <HeroButton label="Commencer une séance" onPress={() => begin(startEmpty)} />
        )}
      </GlossCard>

      {paused || comeback || season ? (
        <Card style={{ ...FIRST, gap: 4 }}>
          {paused ? <ListRow title="Pause protégée" subtitle="Toucher pour reprendre" left={<Disc icon="pause" />} onPress={() => router.push('/pause')} /> : null}
          {comeback ? (
            <ListRow title="Reprise" subtitle={`Une séance courte pour repartir, ${REWARDS.coins.comeback} jetons`} left={<Disc icon="swap" />} onPress={() => router.push('/comeback')} />
          ) : null}
          {season ? (
            <ListRow title="Ma saison" subtitle={week > SEASON_WEEKS ? 'Terminée, le bilan est prêt' : `Semaine ${week} sur ${SEASON_WEEKS}`} left={<Disc icon="flag" />} onPress={() => router.push('/season')} />
          ) : null}
        </Card>
      ) : null}

      <Card style={paused || comeback || season ? undefined : FIRST}>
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
        {routines.length ? null : <Txt c="muted">Enregistre tes séances habituelles pour les lancer d’un geste.</Txt>}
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

      <QuestList title="Défis du jour" note={MODE_NOTE[plan.mode]} quests={p.quests.filter((q) => q.period === 'day')} />

      {locked ? (
        <Card style={{ paddingVertical: 8 }}>
          <ListRow
            title="Mon quotidien" subtitle="Bilan du matin, repas, météo du corps, soirée"
            right={<Txt v="label" c="gold">Premium</Txt>} onPress={openPremium}
          />
        </Card>
      ) : <Card>
        <Txt v="heading">Mon quotidien</Txt>
        <ListRow title="Mon matin" subtitle="Bilan et objectif du jour" onPress={() => router.push('/morning')} />
        <ListRow
          title="Mes repas" onPress={() => router.push('/meals')}
          subtitle={food.proteinGoal ? `${num(eaten)} g de protéines sur ${num(food.proteinGoal)}` : 'Suivi des protéines'}
        />
        <ListRow
          title="Mes compléments" onPress={() => router.push('/supplements')}
          subtitle={!supplements.length ? 'Rappels de prise' : due.length ? `Encore ${plural(due.length, 'prise')} aujourd’hui` : 'Tout est pris aujourd’hui'}
        />
        <ListRow
          title="Météo du corps" onPress={() => router.push('/check')}
          subtitle={checks.some((x) => x.date === today) ? 'Répondu aujourd’hui' : 'Nuit, énergie, courbatures'}
        />
        {trained ? null : <ListRow title="Jour de repos" subtitle="Marche, étirements, sommeil" onPress={() => router.push('/rest-day')} />}
        <ListRow title="Ma soirée" subtitle="Sept minutes de récupération" onPress={() => router.push('/evening')} />
        {HEALTH_SOURCE ? <ListRow title="Ma montre" subtitle="Sommeil, pas et fréquence cardiaque" onPress={() => router.push('/health')} /> : null}
      </Card>}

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
