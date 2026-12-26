import { router } from 'expo-router';
import { View } from 'react-native';

import { OBJECTIVES, PROGRAMS } from '@/data/programs';
import { plural } from '@/lib/format';
import { newId } from '@/lib/id';
import { weekDays } from '@/lib/workout';
import { getState, startEmpty, startProgram, startRoutine, useStore } from '@/store/store';
import { WeekBar } from '@/ui/barbell';
import { confirm } from '@/ui/dialogs';
import { QuestList, Wallet } from '@/ui/game';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, GlossCard, IconButton, ListRow, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const DAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const DAY_NAMES = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** Lance une séance, après confirmation si une autre est déjà en cours. */
async function begin(start: () => void) {
  if (getState().active) {
    const replace = await confirm(
      'Une séance est déjà en cours', 'Si tu en commences une nouvelle, la séance en cours est perdue.', 'La remplacer',
    );
    if (!replace) return router.push('/session');
  }
  start();
  router.push('/session');
}

export default function Home() {
  const c = useColors();
  const now = useNow(60000);
  const p = useProgress();
  const active = useStore((s) => s.active);
  const workouts = useStore((s) => s.workouts);
  const routines = useStore((s) => s.routines);
  const objective = useStore((s) => s.settings.objective);
  const days = weekDays(workouts, now);
  const left = p.week.target - p.week.done;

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
          {left > 0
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

      <QuestList title="Quêtes du jour" quests={p.quests.filter((q) => q.period === 'day')} />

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
        <Button
          kind="plain" label="Créer un programme" icon="plus"
          onPress={() => router.push({ pathname: '/routine/[id]', params: { id: newId() } })}
        />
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
