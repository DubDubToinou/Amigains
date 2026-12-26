import { router } from 'expo-router';
import { useState } from 'react';

import {
  fetchChallenges, fetchFeed, fetchFriends, PAGE, type Challenge, type Post,
} from '@/lib/community';
import { dayKey, dayLabel, num, plural } from '@/lib/format';
import { RANK_PERIODS, rankRange, type RankPeriod } from '@/lib/ranking';
import { syncWorkouts } from '@/lib/sync';
import { useLoad } from '@/ui/hooks';
import { Button, Card, Chip, Empty, IconButton, ListRow, Loading, Page, Row, Segmented, Txt } from '@/ui/kit';
import { attempt, metricText, PostCard, RankRow, WithAccount } from '@/ui/social';

type Tab = 'feed' | 'friends' | 'challenges';

export default function Community() {
  const [tab, setTab] = useState<Tab>('feed');
  return (
    <Page top>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="title">Communauté</Txt>
        <IconButton icon="profile" size={28} label="Mon profil" onPress={() => router.push('/profile')} />
      </Row>
      <WithAccount>
        {(me) => (
          <>
            <Segmented<Tab>
              value={tab} onChange={setTab}
              options={[
                { value: 'feed', label: 'Fil' },
                { value: 'friends', label: 'Classement' },
                { value: 'challenges', label: 'Défis' },
              ]}
            />
            {tab === 'feed' ? <Feed me={me} /> : tab === 'friends' ? <Friends me={me} /> : <Challenges me={me} />}
          </>
        )}
      </WithAccount>
    </Page>
  );
}

const Failed = ({ text, retry }: { text: string; retry: () => void }) => (
  <Empty title="Chargement impossible" text={text} action={<Button kind="plain" label="Réessayer" onPress={retry} />} />
);

function Feed({ me }: { me: string }) {
  const [scope, setScope] = useState<'all' | 'following'>('all');
  const { data, setData, error, reload } = useLoad(() => fetchFeed(me, { scope }), `${me} ${scope}`);
  const [more, setMore] = useState(false);
  const patch = (id: string, next: Post | null) =>
    setData((list) => list && list.flatMap((p) => (p.id === id ? (next ? [next] : []) : [p])));

  return (
    <>
      <Row style={{ flexWrap: 'wrap' }}>
        <Chip label="Tout le monde" on={scope === 'all'} onPress={() => setScope('all')} />
        <Chip label="Mes abonnements" on={scope === 'following'} onPress={() => setScope('following')} />
      </Row>
      <Button icon="plus" label="Publier" onPress={() => router.push('/post-new')} />
      {error && !data ? <Failed text={error} retry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data?.length === 0 ? (
        <Empty
          title={scope === 'all' ? 'Ouvre le bal' : 'Rien pour l’instant'}
          text={scope === 'all' ? 'Personne n’a encore publié. Partage ta dernière séance.' : 'Abonne-toi à d’autres sportifs pour voir leurs séances ici.'}
          action={scope === 'following' ? <Button kind="plain" label="Trouver des amis" onPress={() => router.push('/people')} /> : undefined}
        />
      ) : null}
      {data?.map((p) => (
        <PostCard key={p.id} post={p} me={me} onChange={(n) => patch(p.id, n)} onGone={() => { patch(p.id, null); void reload(); }} />
      ))}
      {data && data.length >= PAGE && data.length % PAGE === 0 ? (
        <Button
          kind="plain" label="Voir plus" busy={more}
          onPress={async () => {
            setMore(true);
            await attempt(async () => {
              const older = await fetchFeed(me, { scope, before: data[data.length - 1].created_at });
              setData([...data, ...older]);
            });
            setMore(false);
          }}
        />
      ) : null}
    </>
  );
}

function Friends({ me }: { me: string }) {
  const [period, setPeriod] = useState<RankPeriod>('week');
  return (
    <>
      <Row style={{ flexWrap: 'wrap' }}>
        {RANK_PERIODS.map((p) => (
          <Chip key={p.value} label={p.label} on={p.value === period} onPress={() => setPeriod(p.value)} />
        ))}
      </Row>
      {/* `key` : un changement de période ne montre jamais les chiffres de la précédente. */}
      <Ranking key={period} me={me} period={period} />
      <Button icon="search" label="Trouver des amis" onPress={() => router.push('/people')} />
    </>
  );
}

function Ranking({ me, period }: { me: string; period: RankPeriod }) {
  const { title, reset } = RANK_PERIODS.find((p) => p.value === period)!;
  const { data, error, reload } = useLoad(async () => {
    await syncWorkouts().catch(() => {});
    const { from, to } = rankRange(period, Date.now());
    return fetchFriends(from, to);
  }, me);
  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  return (
    <Card>
      <Txt v="heading">{title}</Txt>
      {data.map((r, i) => (
        <RankRow
          key={r.user_id} rank={i + 1} me={me} person={{ ...r, id: r.user_id }}
          value={`${num(r.xp)} XP`} sub={plural(r.sessions, 'séance')}
        />
      ))}
      <Txt v="small" c="muted">
        {data.length > 1
          ? reset
          : 'Tu es seul pour l’instant. Vous apparaissez ici dès que vous vous abonnez l’un à l’autre.'}
      </Txt>
    </Card>
  );
}

function Challenges({ me }: { me: string }) {
  const { data, error, reload } = useLoad(() => fetchChallenges(me, dayKey(Date.now())), me);
  const row = (c: Challenge) => (
    <ListRow
      key={c.id} title={c.title}
      subtitle={`${metricText(c.metric, c.target)} avant le ${dayLabel(c.ends_on)}, ${plural(c.members, 'participant')}`}
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: c.id } })}
    />
  );
  const mine = data?.filter((c) => c.joined) ?? [];
  const others = data?.filter((c) => !c.joined) ?? [];
  return (
    <>
      <Button icon="plus" label="Lancer un défi" onPress={() => router.push('/challenge-new')} />
      {error && !data ? <Failed text={error} retry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {mine.length ? <Card><Txt v="heading">Mes défis</Txt>{mine.map(row)}</Card> : null}
      {others.length ? <Card><Txt v="heading">À rejoindre</Txt>{others.map(row)}</Card> : null}
      {data?.length === 0 ? <Empty title="Aucun défi en cours" text="Lance le premier : un nombre de séances, un volume ou un temps d’entraînement à atteindre ensemble." /> : null}
    </>
  );
}
