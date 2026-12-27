import { useState } from 'react';
import { View } from 'react-native';

import { OBJECTIVES } from '@/data/programs';
import { ago, dayKey, plural } from '@/lib/format';
import {
  deleteCircleMessage, fetchCircle, joinCircle, leaveCircle, weekQuestion, writeCircle, type CircleMessage,
} from '@/lib/together';
import type { Objective } from '@/lib/types';
import { weekStart } from '@/lib/workout';
import { useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import { useLoad, useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Field, GlossCard, IconButton, Loading, Page, Row, Txt } from '@/ui/kit';
import { ObjectivePicker } from '@/ui/pickers';
import { attempt, Avatar, SafetyMenu, WithAccount } from '@/ui/social';
import { useColors } from '@/ui/theme';
import { Failed } from '@/ui/together';

export default function CircleScreen() {
  return <Page><WithAccount>{(me) => <CircleView me={me} />}</WithAccount></Page>;
}

function CircleView({ me }: { me: string }) {
  const c = useColors();
  const now = useNow(60000);
  const objective = useStore((s) => s.settings.objective);
  const [theme, setTheme] = useState<Objective>(objective === 'bienetre' ? 'forme' : objective);
  const [answer, setAnswer] = useState('');
  const [win, setWin] = useState('');
  const { data, error, reload } = useLoad(() => fetchCircle(me), me);
  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  const { circle, people, messages } = data;
  const week = dayKey(weekStart(now));

  if (!circle)
    return (
      <>
        <Txt v="title">Les cercles</Txt>
        <Txt c="muted">Dix personnes au plus, avec le même objectif que toi, et une question par semaine. Quand l’une réussit, tout le cercle le voit.</Txt>
        <ObjectivePicker value={theme} onChange={setTheme} without="bienetre" />
        <Info icon="shield" title="Tu ne connais pas ces personnes" text="Elles verront ton nom public et ce que tu écris ici, rien d’autre. Ne donne ni adresse ni numéro. Tu peux signaler, bloquer ou partir à tout moment." />
        <Button label="Rejoindre un cercle" onPress={async () => { if (await attempt(() => joinCircle(theme))) await reload(); }} />
      </>
    );

  const answers = messages.filter((m) => m.kind === 'answer' && m.week === week);
  const wins = messages.filter((m) => m.kind === 'win').slice(0, 10);
  const answered = answers.some((m) => m.author.id === me);
  const send = async (kind: CircleMessage['kind'], text: string, clear: (t: string) => void) => {
    if (!(await attempt(() => writeCircle(circle.id, kind, text)))) return;
    clear('');
    await reload();
  };
  return (
    <>
      <Txt v="title">Ton cercle</Txt>
      <Txt c="muted">{OBJECTIVES[circle.theme as Objective]?.label ?? 'Même objectif'}, {plural(people.length, 'personne')}</Txt>
      <GlossCard>
        <Txt c="onGlossMuted">La question de la semaine</Txt>
        <Txt v="heading" c="onGloss">{weekQuestion(week)}</Txt>
      </GlossCard>
      {answered ? null : (
        <Card>
          <Field label="Ta réponse" value={answer} onChangeText={setAnswer} maxLength={300} multiline />
          <Button label="Répondre" disabled={!answer.trim()} onPress={() => send('answer', answer, setAnswer)} />
        </Card>
      )}
      {answers.length ? (
        <Card>
          <Txt v="heading">Les réponses</Txt>
          {answers.map((m) => <Message key={m.id} m={m} me={me} now={now} reload={reload} />)}
        </Card>
      ) : <Txt c="muted">Personne n’a encore répondu cette semaine. Ouvre le bal.</Txt>}
      <Card>
        <Row>
          <Icon name="trophy" color={c.gold} />
          <Txt v="heading">Les victoires</Txt>
        </Row>
        {wins.map((m) => <Message key={m.id} m={m} me={me} now={now} reload={reload} />)}
        {wins.length ? null : <Txt c="muted">Un objectif atteint, même petit ? Dis-le ici.</Txt>}
        <Field label="Ma victoire" placeholder="Ma première traction" value={win} onChangeText={setWin} maxLength={120} />
        <Button kind="plain" label="L’annoncer au cercle" disabled={!win.trim()} onPress={() => send('win', win, setWin)} />
      </Card>
      <Button
        kind="danger" label="Quitter ce cercle"
        onPress={async () => {
          if ((await confirm('Quitter ce cercle ?', 'Tu pourras en rejoindre un autre.', 'Quitter')) && (await attempt(() => leaveCircle(me)))) await reload();
        }}
      />
    </>
  );
}

function Message({ m, me, now, reload }: { m: CircleMessage; me: string; now: number; reload: () => Promise<void> }) {
  const [menu, setMenu] = useState(false);
  const mine = m.author.id === me;
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ alignItems: 'flex-start' }}>
        <Avatar person={m.author} size={32} />
        <View style={{ flex: 1 }}>
          <Txt v="small" c="muted">{mine ? 'Toi' : m.author.display_name}, {ago(Date.parse(m.created_at), now)}</Txt>
          <Txt>{m.body}</Txt>
        </View>
        {mine ? (
          <IconButton icon="trash" size={18} label="Supprimer" onPress={async () => { if (await attempt(() => deleteCircleMessage(m.id))) await reload(); }} />
        ) : <IconButton icon="more" size={18} label="Signaler ou bloquer" onPress={() => setMenu(!menu)} />}
      </Row>
      {menu ? <SafetyMenu type="circle_message" id={m.id} authorId={m.author.id} onHidden={reload} /> : null}
    </View>
  );
}
