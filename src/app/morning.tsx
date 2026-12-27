import { router } from 'expo-router';
import { Platform } from 'react-native';

import { PROGRAMS } from '@/data/programs';
import { dateLabel, dayKey } from '@/lib/format';
import { morningFor, type MorningAction } from '@/lib/morning';
import { PROFILES } from '@/lib/profile';
import { getState, startProgram, startRoutine, useStore } from '@/store/store';
import { WeekBar } from '@/ui/barbell';
import { begin } from '@/ui/begin';
import { Disc, Info } from '@/ui/blocks';
import { QuestList } from '@/ui/game';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, GlossCard, ListRow, Page, Txt } from '@/ui/kit';
import { useMorningData } from '@/ui/reminders';

function run(a: MorningAction) {
  if (a.type === 'open') return router.push(a.to);
  if (a.type === 'program') return begin(() => startProgram(PROGRAMS.find((p) => p.id === a.id)!));
  const routine = getState().routines.find((r) => r.id === a.id);
  if (routine) begin(() => startRoutine(routine));
}

export default function MorningScreen() {
  const now = useNow(60000);
  const m = morningFor(useMorningData(), now);
  const p = useProgress();
  const active = useStore((s) => s.active);
  const morning = useStore((s) => s.settings.morning);
  const checks = useStore((s) => s.checks);
  const ask = m.kind !== 'pause' && !checks.some((x) => x.date === dayKey(now));

  return (
    <Page>
      <Txt v="title">Ton bilan du jour</Txt>
      <Txt c="muted">{dateLabel(now)}</Txt>
      {ask ? (
        <Card>
          <Txt v="heading">Quelle est ta météo du jour ?</Txt>
          <Txt c="muted">Ta nuit, ton énergie, tes courbatures. Ton objectif et tes défis s’adaptent à ta réponse.</Txt>
          <Button label="Donner ma météo" icon="heart" onPress={() => router.push('/check')} />
        </Card>
      ) : null}
      <GlossCard>
        <Txt v="small" c="onGlossMuted">Objectif du jour, {PROFILES[m.profile].toLowerCase()}</Txt>
        <Txt v="title" c="onGloss">{m.goal}</Txt>
        <Txt c="onGlossMuted">{m.advice}</Txt>
      </GlossCard>
      {active ? (
        <Button label={`Reprendre : ${active.title}`} icon="play" onPress={() => router.push('/session')} />
      ) : (
        <Button
          kind={ask ? 'plain' : 'primary'} label={m.action.type === 'open' ? m.action.label : 'Commencer la séance'} icon={m.action.type === 'open' ? undefined : 'play'}
          onPress={() => run(m.action)}
        />
      )}
      <Card>
        <Txt v="heading">Où tu en es</Txt>
        <WeekBar done={p.week.done} target={p.week.target} />
        <Txt>{m.state}</Txt>
        {m.body ? <ListRow title="Ta météo du jour" subtitle={m.body} left={<Disc icon="heart" />} onPress={() => router.push('/check')} /> : null}
      </Card>
      {m.kind === 'pause' ? null : <QuestList title="Défis du jour" quests={p.quests.filter((q) => q.period === 'day')} />}
      {m.habits.length ? (
        <Card>
          <Txt v="heading">Tes habitudes</Txt>
          {m.habits.map((h) => <Txt key={h}>{h}</Txt>)}
        </Card>
      ) : null}
      {Platform.OS === 'web' ? null : (
        <Button kind="plain" label={morning ? 'Régler mes notifications' : 'Recevoir ce bilan chaque matin'} onPress={() => router.push('/notifications')} />
      )}
      <Info
        icon="shield" title="Un repère, pas une obligation"
        text="Si tu as mal ou si tu te sens malade, repose-toi et demande un avis médical. Ton sommeil et ta forme restent dans l’app, jamais dans une notification."
      />
    </Page>
  );
}
