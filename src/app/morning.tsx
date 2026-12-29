import { router } from 'expo-router';
import { Platform } from 'react-native';

import { PROGRAMS } from '@/data/programs';
import { savedName, tr } from '@/i18n';
import { dateLabel, dayKey } from '@/lib/format';
import { morningFor, type DayKind, type MorningAction } from '@/lib/morning';
import { usePremium } from '@/lib/premium';
import { PROFILES } from '@/lib/profile';
import { timeAt, timeLabel, usualTime } from '@/lib/schedule';
import type { TimeOfDay } from '@/lib/types';
import { getState, setSlot, startProgram, startRoutine, useStore } from '@/store/store';
import { WeekBar } from '@/ui/barbell';
import { begin } from '@/ui/begin';
import { Disc, Info } from '@/ui/blocks';
import { QuestList } from '@/ui/game';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, GlossCard, ListRow, Page, Txt } from '@/ui/kit';
import { useMorningData } from '@/ui/reminders';
import { TimePicker } from '@/ui/time';

function run(a: MorningAction) {
  if (a.type === 'open') return router.push(a.to);
  if (a.type === 'program') return begin(() => startProgram(PROGRAMS.find((p) => p.id === a.id)!));
  const routine = getState().routines.find((r) => r.id === a.id);
  if (routine) begin(() => startRoutine(routine));
}

export default function MorningScreen() {
  const now = useNow(60000);
  const { locked } = usePremium();
  const m = morningFor(useMorningData(), now, locked);
  const p = useProgress();
  const active = useStore((s) => s.active);
  const morning = useStore((s) => s.settings.morning);
  const checks = useStore((s) => s.checks);
  const ask = m.kind !== 'pause' && !checks.some((x) => x.date === dayKey(now));

  return (
    <Page>
      <Txt v="title">{tr('Ton bilan du jour')}</Txt>
      <Txt c="muted">{dateLabel(now)}</Txt>
      {ask ? (
        <Card>
          <Txt v="heading">{tr('Quelle est ta météo du jour ?')}</Txt>
          <Txt c="muted">{tr('Ta nuit, ton énergie, tes courbatures. Ton objectif et tes défis s’adaptent à ta réponse.')}</Txt>
          <Button label={tr('Donner ma météo')} icon="heart" onPress={() => router.push('/check')} />
        </Card>
      ) : null}
      <GlossCard>
        <Txt v="small" c="onGlossMuted">{tr('Objectif du jour, {0}', PROFILES[m.profile].toLowerCase())}</Txt>
        <Txt v="title" c="onGloss">{m.goal}</Txt>
        <Txt c="onGlossMuted">{m.advice}</Txt>
      </GlossCard>
      {active ? (
        <Button label={tr('Reprendre : {0}', savedName(active.title))} icon="play" onPress={() => router.push('/session')} />
      ) : (
        <Button
          kind={ask ? 'plain' : 'primary'} label={m.action.type === 'open' ? m.action.label : tr('Commencer la séance')} icon={m.action.type === 'open' ? undefined : 'play'}
          onPress={() => run(m.action)}
        />
      )}
      <WhenCard kind={m.kind} time={m.time} now={now} />
      <Card>
        <Txt v="heading">{tr('Où tu en es')}</Txt>
        <WeekBar done={p.week.done} target={p.week.target} />
        <Txt>{m.state}</Txt>
        {m.body ? <ListRow title={tr('Ta météo du jour')} subtitle={m.body} left={<Disc icon="heart" />} onPress={() => router.push('/check')} /> : null}
      </Card>
      {m.kind === 'pause' ? null : <QuestList title={tr('Défis du jour')} quests={p.quests.filter((q) => q.period === 'day')} />}
      {m.habits.length ? (
        <Card>
          <Txt v="heading">{tr('Tes habitudes')}</Txt>
          {m.habits.map((h) => <Txt key={h}>{h}</Txt>)}
        </Card>
      ) : null}
      {Platform.OS === 'web' ? null : (
        <Button kind="plain" label={morning ? tr('Régler mes notifications') : tr('Recevoir ce bilan chaque matin')} onPress={() => router.push('/notifications')} />
      )}
      <Info
        icon="shield" title={tr('Un repère, pas une obligation')}
        text={tr('Si tu as mal ou si tu te sens malade, repose-toi et demande un avis médical. Ton sommeil et ta forme restent dans l’app, jamais dans une notification.')}
      />
    </Page>
  );
}

/** Heure de la séance du jour : l'habitude est déjà réglée, un geste suffit pour la changer. */
function WhenCard({ kind, time, now }: { kind: DayKind; time: TimeOfDay | null; now: number }) {
  const reminders = useStore((s) => s.settings.reminders);
  const scheduled = useStore((s) => s.schedule.length > 0);
  if (kind === 'pause' || kind === 'fait') return null;
  const plan = () => setSlot(usualTime(getState().workouts));
  const left = time ? timeAt(dayKey(now), time) - now : 0;
  return (
    <Card>
      <Txt v="heading">{time ? tr('À quelle heure aujourd’hui ?') : kind === 'repos' ? tr('Envie de t’entraîner quand même ?') : tr('Tu y vas à quelle heure ?')}</Txt>
      {time ? (
        <>
          <TimePicker value={time} onChange={setSlot} />
          <Txt v="small" c="muted" style={{ textAlign: 'center' }}>
            {!reminders ? tr('Rappels de séance coupés dans tes réglages.')
              : left > 3_600_000 ? tr('Je te préviens à {0}.', timeLabel({ ...time, hour: time.hour - 1 }))
                : left > 0 ? tr('C’est dans moins d’une heure : pas de rappel, à toi de jouer.') : tr('L’heure est passée. Tu peux la repousser.')}
          </Txt>
          <Button kind="plain" label={tr('Pas aujourd’hui')} onPress={() => setSlot(null)} />
        </>
      ) : <Button kind="plain" label={tr('Choisir une heure')} icon="timer" onPress={plan} />}
      <Button kind="plain" label={scheduled ? tr('Modifier mes jours') : tr('Choisir mes jours d’entraînement')} icon="calendar" onPress={() => router.push('/training')} />
    </Card>
  );
}
