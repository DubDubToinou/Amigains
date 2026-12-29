import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { exerciseName, getExercise } from '@/data/catalog';
import { savedName, tr } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { clock, dateLabel, duration, kg, num, plural, volumeLabel } from '@/lib/format';
import { levelItems } from '@/lib/avatar';
import { levelCoins } from '@/lib/economy';
import { REWARDS, unlockedBy } from '@/lib/game';
import { newId } from '@/lib/id';
import { setText } from '@/lib/measures';
import { routinesFull, usePremium } from '@/lib/premium';
import { worthRoutine } from '@/lib/routine-from';
import { doneSetCount, newRecords, workoutVolume } from '@/lib/workout';
import { deleteWorkout, useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { celebrateCoins } from '@/ui/coin-burst';
import { ExerciseThumb } from '@/ui/exercise-visual';
import { confirm } from '@/ui/dialogs';
import { Coins } from '@/ui/game';
import { useLife } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Empty, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const Big = ({ value, label }: { value: string; label: string }) => (
  <View style={{ flexGrow: 1 }}>
    <Txt v="title">{value}</Txt>
    <Txt v="small" c="muted">{label}</Txt>
  </View>
);

export default function WorkoutScreen() {
  const c = useColors();
  /** `fresh` : la séance vient de se terminer. `free` : elle a été faite sans programme. */
  const { id, fresh, free } = useLocalSearchParams<{ id: string; fresh?: string; free?: string }>();
  const workouts = useStore((s) => s.workouts);
  const settings = useStore((s) => s.settings);
  const routines = useStore((s) => s.routines);
  const { locked } = usePremium();
  const [declined, setDeclined] = useState(false);
  const life = useLife();
  const { session } = useAuth();
  const w = workouts.find((x) => x.id === id);
  const won = useMemo(() => unlockedBy(id, workouts, settings, life), [id, workouts, settings, life]);
  const coins = fresh ? (won?.coins ?? 0) : 0;
  useEffect(() => celebrateCoins(coins), [coins]);
  if (!w || !won) return <Page><Empty title={tr('Séance introuvable')} text={tr('Elle a peut-être été supprimée.')} /></Page>;

  const volume = workoutVolume(w);
  const records = newRecords(w, workouts);
  // Trois programmes au plus en gratuit : inutile de proposer ce qui ne pourra pas être enregistré.
  const offerRoutine = !!free && !declined && !routinesFull(routines.length, locked) && worthRoutine(w, routines);

  return (
    <Page>
      <View>
        <Txt v="hero">{fresh ? tr('Séance terminée') : savedName(w.title)}</Txt>
        <Txt c="muted">{fresh ? `${savedName(w.title)}, ` : ''}{dateLabel(w.startedAt)}</Txt>
      </View>

      <Card>
        <Row style={{ alignItems: 'flex-start' }}>
          <Big value={duration(w.endedAt - w.startedAt)} label={tr('Durée')} />
          <Big value={num(doneSetCount(w))} label={tr('Séries')} />
          {volume ? <Big value={volumeLabel(volume)} label={tr('Soulevés')} /> : null}
        </Row>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="heading">{tr('Gagné')}</Txt>
          <Row>
            <Row style={{ gap: 3 }}>
              <Txt v="strong">{tr('+{0} XP', won.gain.xp)}</Txt>
              <Icon name="bolt" size={18} color={c.xp} />
            </Row>
            <Coins n={won.coins} />
          </Row>
        </Row>
        {won.gain.xp ? null : <Txt c="muted">{tr('Valide au moins 3 séries ou 10 minutes de cardio pour qu’une séance rapporte de l’XP et des jetons.')}</Txt>}
        {won.gain.comeback ? <Line icon="heart" color={c.accent} text={tr('Bonus de retour')} coins={REWARDS.coins.comeback} /> : null}
        {won.streak ? <Line icon="flame" color={c.streak} text={tr('Streak de {0}', plural(won.streak, 'semaine'))} /> : null}
        {won.levelUp ? <Line icon="bolt" color={c.xp} text={tr('Niveau {0} atteint', won.levelUp)} coins={levelCoins(won.levelUp) - levelCoins(won.levelFrom)} /> : null}
        {won.levelUp ? levelItems().filter((x) => x.level > won.levelFrom && x.level <= won.levelUp!).map((x) => (
          <Pressable key={x.item.id} accessibilityRole="button" onPress={() => router.push('/avatar')}>
            <Line icon="star" color={c.gold} text={tr('Pour ton avatar : {0}', x.item.name)} />
          </Pressable>
        )) : null}
        {won.quests.map((q) => <Line key={q.id} icon="check" color={c.accent} text={tr('Quête : {0}', q.label)} coins={q.coins} />)}
        {won.badges.map((b) => <Line key={b.id} icon="medal" color={c.gold} text={tr('Badge : {0}', b.label)} coins={b.coins} />)}
      </Card>

      {records.length ? (
        <Card>
          <Txt v="heading">{records.length > 1 ? tr('Records battus') : tr('Record battu')}</Txt>
          {records.map((r) => (
            <Line
              key={r.exerciseId + r.label} icon="trophy" color={c.gold}
              text={tr('{0} : {1}', exerciseName(r.exerciseId), r.label === 'kg' ? kg(r.value) : r.label === 'seconds' ? clock(r.value) : plural(r.value, 'répétition'))}
            />
          ))}
        </Card>
      ) : null}

      {offerRoutine ? (
        <Info icon="exercises" title={tr('En faire un programme ?')} text={tr('Retrouve ces exercices, séries et temps de repos en un geste. Tu pourras tout ajuster avant d’enregistrer.')}>
          <Row>
            <Button kind="plain" label={tr('Non merci')} style={{ flex: 1 }} onPress={() => setDeclined(true)} />
            <Button
              kind="plain" icon="plus" label={tr('Créer')} style={{ flex: 1 }}
              onPress={() => router.push({ pathname: '/routine/[id]', params: { id: newId(), from: w.id } })}
            />
          </Row>
        </Info>
      ) : null}

      <Button kind="plain" icon="camera" label={tr('Partager en photo ou en story')} onPress={() => router.push({ pathname: '/photo-session/[id]', params: { id: w.id } })} />
      <Button
        label={tr('Partager avec la communauté')} kind={fresh ? 'primary' : 'plain'}
        onPress={() =>
          session ? router.push({ pathname: '/post-new', params: { workout: w.id } }) : router.push('/sign-in')
        }
      />
      {fresh ? <Button kind="plain" label={tr('Retour à l’accueil')} onPress={() => router.dismissTo('/')} /> : null}

      {w.exercises.map((e) => (
        <Card key={e.id} style={{ gap: 6 }}>
          <Row>
            <ExerciseThumb exercise={getExercise(e.exerciseId)} size={44} />
            <Txt v="heading" style={{ flex: 1 }}>{exerciseName(e.exerciseId)}</Txt>
          </Row>
          {e.sets.map((s, i) => (
            <Txt key={s.id}>
              {tr('{0} : {1}', s.kind === 'warmup' ? tr('Échauffement') : tr('Série {0}', e.sets.slice(0, i + 1).filter((x) => x.kind === 'work').length), setText(e.exerciseId, e.mode, s))}
            </Txt>
          ))}
        </Card>
      ))}

      <Button
        kind="danger" icon="trash" label={tr('Supprimer cette séance')}
        onPress={async () => {
          const ok = await confirm(tr('Supprimer cette séance ?'), tr('L’XP et les jetons qu’elle a rapportés seront retirés.'), tr('Supprimer'), 'danger');
          if (!ok) return;
          router.dismissTo('/');
          deleteWorkout(w.id);
        }}
      />
    </Page>
  );
}

function Line({ icon, color, text, coins }: { icon: 'heart' | 'flame' | 'bolt' | 'check' | 'medal' | 'star' | 'trophy'; color: string; text: string; coins?: number }) {
  return (
    <Row>
      <Icon name={icon} size={20} color={color} />
      <Txt style={{ flex: 1 }}>{text}</Txt>
      {coins ? <Coins n={coins} /> : null}
    </Row>
  );
}
