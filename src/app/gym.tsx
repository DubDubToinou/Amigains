import { router } from 'expo-router';
import { useState } from 'react';

import { tr } from '@/i18n';
import { ago } from '@/lib/format';
import { askHelp, cancelHelp, createGym, fetchMyGym, giveHelp, joinGym, leaveGym, searchGyms, type Gym } from '@/lib/together';
import { Info } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { useLoad, useNow } from '@/ui/hooks';
import { Button, Card, Chip, Field, GlossCard, IconButton, ListRow, Loading, Page, Row, Txt } from '@/ui/kit';
import { attempt, Avatar, SafetyMenu, WithAccount } from '@/ui/social';
import { Failed } from '@/ui/together';

export default function GymScreen() {
  return <Page><WithAccount>{(me) => <GymView me={me} />}</WithAccount></Page>;
}

function GymView({ me }: { me: string }) {
  const now = useNow(30000);
  const { data, error, reload } = useLoad(() => fetchMyGym(me), me);
  const [note, setNote] = useState('');
  const [menu, setMenu] = useState<string | null>(null);
  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  const { gym, people, requests } = data;
  if (!gym) return <Find me={me} onJoined={reload} />;
  const mine = requests.find((r) => r.author.id === me);

  return (
    <>
      <GlossCard>
        <Txt v="title" c="onGloss">{gym.name}</Txt>
        <Txt c="onGlossMuted">{gym.city}</Txt>
      </GlossCard>
      <Card>
        <Txt v="heading">{tr('Quelqu’un pour m’assurer ?')}</Txt>
        {mine ? (
          <>
            <Txt>« {mine.note} »</Txt>
            <Txt c={mine.helper ? 'accent' : 'muted'}>{mine.helper ? tr('{0} arrive.', mine.helper.display_name) : tr('Ta demande est visible par les membres de ta salle pendant deux heures.')}</Txt>
            <Button kind="plain" label={mine.helper ? tr('C’est fait, merci') : tr('Retirer ma demande')} onPress={async () => { if (await attempt(() => cancelHelp(mine.id))) await reload(); }} />
          </>
        ) : (
          <>
            <Field label={tr('Où et quand')} placeholder={tr('Développé couché, banc du fond, dans 10 minutes')} value={note} onChangeText={setNote} maxLength={140} />
            <Button
              label={tr('Demander')} disabled={!note.trim()}
              onPress={async () => {
                if (!(await attempt(() => askHelp(gym.id, note)))) return;
                setNote('');
                await reload();
              }}
            />
          </>
        )}
      </Card>
      {requests.filter((r) => r.author.id !== me).map((r) => (
        <Card key={r.id}>
          <Row>
            <Avatar person={r.author} size={36} />
            <Txt v="strong" style={{ flex: 1 }}>{tr('{0} cherche quelqu’un', r.author.display_name)}</Txt>
            <IconButton icon="more" label={tr('Signaler ou bloquer')} onPress={() => setMenu(menu === r.id ? null : r.id)} />
          </Row>
          <Txt>« {r.note} »</Txt>
          <Txt v="small" c="muted">{ago(Date.parse(r.created_at), now)}</Txt>
          {menu === r.id ? <SafetyMenu type="gym_request" id={r.id} authorId={r.author.id} onHidden={reload} /> : null}
          {r.helper ? <Txt v="label" c="accent">{r.helper.id === me ? tr('Tu y vas') : tr('{0} y va', r.helper.display_name)}</Txt> : (
            <Button label={tr('J’arrive')} onPress={async () => { if (await attempt(() => giveHelp(r.id))) await reload(); }} />
          )}
        </Card>
      ))}
      <Card>
        <Txt v="heading">{tr('Ils s’entraînent ici')}</Txt>
        {people.map((p) => (
          <ListRow key={p.id} title={p.display_name} subtitle={`@${p.username}`} left={<Avatar person={p} size={38} />} onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })} />
        ))}
        {people.length ? null : <Txt c="muted">{tr('Tu es la première personne de cette salle. Parles-en autour de toi.')}</Txt>}
      </Card>
      <Info icon="shield" title={tr('Reste prudent')} text={tr('Retrouvez-vous à la salle, pas ailleurs. Pour une charge très lourde, demande d’abord à un coach. Seuls les membres qui se sont ajoutés à cette salle se voient, sans horaires ni position.')} />
      <Button
        kind="danger" label={tr('Quitter cette salle')}
        onPress={async () => {
          if ((await confirm(tr('Quitter la salle ?'), tr('Ses membres ne te verront plus, et tu ne les verras plus.'), tr('Quitter'), 'danger')) && (await attempt(() => leaveGym(me)))) await reload();
        }}
      />
      <Button kind="plain" label={tr('Signaler cette salle')} onPress={() => setMenu(menu === gym.id ? null : gym.id)} />
      {menu === gym.id ? <SafetyMenu type="gym" id={gym.id} authorId={null} onHidden={reload} /> : null}
    </>
  );
}

function Find({ me, onJoined }: { me: string; onJoined: () => Promise<void> }) {
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Gym[] | null>(null);
  const [city, setCity] = useState('');
  const [adding, setAdding] = useState(false);
  const join = async (id: string) => {
    if (!(await confirm(tr('T’ajouter à cette salle ?'), tr('Ses membres verront ton nom public. Ni tes horaires, ni ta position, ni tes séances.'), tr('M’ajouter')))) return;
    if (await attempt(() => joinGym(id, me))) await onJoined();
  };
  return (
    <>
      <Txt v="title">{tr('Ma salle')}</Txt>
      <Txt c="muted">{tr('Retrouve les gens de ta salle qui l’acceptent, et demande quelqu’un pour t’assurer sur une série lourde.')}</Txt>
      <Card>
        <Field label={tr('Nom ou ville')} value={query} onChangeText={setQuery} maxLength={60} />
        <Button label={tr('Chercher')} disabled={query.trim().length < 2} onPress={() => attempt(async () => setFound(await searchGyms(query)))} />
        {found?.map((g) => <ListRow key={g.id} title={g.name} subtitle={g.city} onPress={() => join(g.id)} />)}
        {found && !found.length ? <Txt c="muted">{tr('Aucune salle à ce nom.')}</Txt> : null}
      </Card>
      {found ? (
        adding ? (
          <Card>
            <Txt v="heading">{tr('Ajouter ma salle')}</Txt>
            <Field label={tr('Nom')} value={query} onChangeText={setQuery} maxLength={60} />
            <Field label={tr('Ville')} value={city} onChangeText={setCity} maxLength={60} />
            <Button
              label={tr('Ajouter')}
              onPress={async () => {
                if (query.trim().length < 2 || city.trim().length < 2) return notice(tr('Il manque une information'), tr('Donne le nom et la ville.'));
                await attempt(async () => {
                  const id = await createGym(query, city);
                  await join(id);
                });
              }}
            />
          </Card>
        ) : <Chip label={tr('Ma salle n’y est pas')} on={false} onPress={() => setAdding(true)} />
      ) : null}
    </>
  );
}
