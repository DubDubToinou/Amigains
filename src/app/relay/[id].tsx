import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { dayKey, plural } from '@/lib/format';
import { answerRelay, fetchRelay, passRelay, relayWeek, type Advice, type Relay } from '@/lib/together';
import { startRoutine } from '@/store/store';
import { begin } from '@/ui/begin';
import { Info } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { useLoad, useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, Empty, Field, GlossCard, ListRow, Loading, Page, Row, Txt } from '@/ui/kit';
import { attempt, Avatar, SafetyMenu, WithAccount } from '@/ui/social';
import { useColors } from '@/ui/theme';
import { Failed, FriendPicker } from '@/ui/together';

export default function RelayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Page><WithAccount>{(me) => <RelayView id={id} me={me} />}</WithAccount></Page>;
}

function RelayView({ id, me }: { id: string; me: string }) {
  const c = useColors();
  const today = dayKey(useNow(60000));
  const { data, error, reload } = useLoad(() => fetchRelay(id), `${id} ${me}`);
  const [passing, setPassing] = useState(false);
  const [report, setReport] = useState<string | null>(null);
  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  const { relay, advice } = data;
  const mine = relay?.legs.find((l) => l.runner?.id === me);
  if (!relay || !mine) return <Empty title="Relais indisponible" text="Il a été fermé ou n’est plus visible." />;
  const runners = relay.legs.filter((l) => l.status === 'running' || l.status === 'done');
  const before = runners.filter((l) => l.status === 'done' && l.runner?.id !== me);
  const week = relayWeek(mine, today);
  const over = week > relay.weeks;

  return (
    <>
      <GlossCard>
        <Txt v="title" c="onGloss">{relay.title}</Txt>
        <Txt c="onGlossMuted">
          {before.length ? `Passé par ${plural(before.length, 'personne')} avant toi` : 'Tu ouvres la chaîne'}
        </Txt>
        <Row style={{ flexWrap: 'wrap' }}>{runners.slice(0, 6).map((l) => (l.runner ? <View key={l.id} style={{ borderWidth: 2, borderColor: c.onGloss, borderRadius: 24 }}><Avatar person={l.runner} /></View> : null))}</Row>
      </GlossCard>
      {mine.status === 'offered' ? (
        <>
          <Info icon="swap" color="gold" title={`${mine.passer?.display_name ?? 'Un ami'} te le transmet`} text={`${plural(relay.weeks, 'semaine')}, ${plural(relay.program.length, 'exercice')}. ${plural(advice.length, 'conseil t’attend', 'conseils t’attendent')} en chemin.`} />
          <Program relay={relay} />
          <Button label="Prendre le relais" onPress={async () => { if (await attempt(() => answerRelay(id, true))) await reload(); }} />
          <Button kind="plain" label="Pas cette fois" onPress={async () => { if (await attempt(() => answerRelay(id, false))) router.back(); }} />
        </>
      ) : (
        <>
          {mine.status === 'running' ? <Txt v="heading">{over ? 'Tu es au bout' : `Semaine ${week} sur ${relay.weeks}`}</Txt> : <Txt v="heading">Tu as passé le relais</Txt>}
          {advice.length ? (
            <Card>
              <Txt v="heading">Leurs conseils, au bon moment</Txt>
              {advice.map((a) => <Tip key={a.id} a={a} me={me} onReport={() => setReport(report === a.id ? null : a.id)} />)}
              {report ? <SafetyMenu type="relay_tip" id={report} authorId={advice.find((a) => a.id === report)?.author_id ?? null} onHidden={reload} /> : null}
            </Card>
          ) : null}
          <Program relay={relay} />
          {mine.status === 'running' ? (
            <>
              <Button label="Lancer la séance" icon="play" disabled={!relay.program.length} onPress={() => begin(() => startRoutine({ id: relay.id, name: relay.title, exercises: relay.program }))} />
              {passing ? <Pass relay={relay} me={me} onDone={async () => { setPassing(false); await reload(); }} /> : (
                <Info icon="flag" color="gold" title="À la fin, c’est ton tour" text="Tu laisses un conseil et tu choisis à qui tu le passes.">
                  <Button kind="plain" label={over ? 'Passer le relais' : 'Le passer dès maintenant'} onPress={() => setPassing(true)} />
                </Info>
              )}
            </>
          ) : null}
          {mine.status === 'done' && relay.legs.some((l) => l.passer?.id === me) ? (
            <Row>
              <Icon name="check" color={c.accent} />
              <Txt style={{ flex: 1 }}>Passé à {relay.legs.filter((l) => l.passer?.id === me).map((l) => l.runner?.display_name).filter(Boolean).join(', ')}.</Txt>
            </Row>
          ) : null}
        </>
      )}
    </>
  );
}

const Program = ({ relay }: { relay: Relay }) => (
  <Card>
    <Txt v="heading">Le programme</Txt>
    {relay.program.map((e) => <ListRow key={e.exerciseId} title={exerciseName(e.exerciseId)} subtitle={`${e.sets} × ${e.reps}`} />)}
    {relay.program.length ? null : <Txt c="muted">Ce programme n’a pas pu être lu.</Txt>}
  </Card>
);

function Tip({ a, me, onReport }: { a: Advice; me: string; onReport: () => void }) {
  const c = useColors();
  return (
    <ListRow
      title={a.body ? `« ${a.body} »` : 'Un conseil t’attend'} subtitle={`Semaine ${a.week}, ${a.author_id === me ? 'toi' : a.author}`}
      onPress={a.body && a.author_id !== me ? onReport : undefined}
      right={<Icon name={a.body ? 'check' : 'lock'} size={20} color={a.body ? c.accent : c.muted} />}
    />
  );
}

function Pass({ relay, me, onDone }: { relay: Relay; me: string; onDone: () => Promise<void> }) {
  const [week, setWeek] = useState(1);
  const [body, setBody] = useState('');
  return (
    <>
      <Card>
        <Txt v="heading">Ton conseil</Txt>
        <Field label="Une phrase utile" placeholder="Dors bien et ne monte pas trop vite." value={body} onChangeText={setBody} maxLength={200} multiline />
        <Txt v="label">Il s’ouvrira en semaine</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {Array.from({ length: relay.weeks }, (_, i) => i + 1).map((n) => <Chip key={n} label={String(n)} on={n === week} onPress={() => setWeek(n)} />)}
        </Row>
      </Card>
      <FriendPicker
        me={me} value={null} title="À qui le passes-tu ?" except={relay.legs.flatMap((l) => l.runner?.id ?? [])}
        onChange={async (p) => {
          if (!body.trim()) return notice('Conseil manquant', 'Écris une phrase pour la personne suivante.');
          if (!(await confirm(`Passer à ${p.display_name} ?`, 'Ton relais s’arrête là, le programme continue sans toi.', 'Passer'))) return;
          if (await attempt(() => passRelay(relay.id, p.id, week, body))) await onDone();
        }}
      />
    </>
  );
}
