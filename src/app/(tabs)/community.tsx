import { router } from 'expo-router';
import { useState } from 'react';

import { exerciseInline } from '@/data/catalog';
import { tr } from '@/i18n';
import {
  fetchChallenges, fetchFeed, fetchFriends, PAGE, type Challenge, type Post,
} from '@/lib/community';
import { ago, dayKey, dayLabel, num, plural } from '@/lib/format';
import { RANK_PERIODS, rankRange, type RankPeriod } from '@/lib/ranking';
import { syncWorkouts } from '@/lib/sync';
import {
  cheerText, climb, duelLeft, fetchCheers, fetchDuels, fetchLives, fetchRelays, fetchRopes, relayWeek,
} from '@/lib/together';
import { Disc } from '@/ui/blocks';
import { BrandBar } from '@/ui/brand';
import { useFeature, useLoad, useNow } from '@/ui/hooks';
import { Button, Card, Chip, Empty, ListRow, Loading, Page, Row, Segmented, Txt } from '@/ui/kit';
import { MyName } from '@/ui/my-name';
import { attempt, Avatar, metricText, PostCard, ProfileButton, RankRow, WithAccount } from '@/ui/social';
import { Failed } from '@/ui/together';

type Tab = 'feed' | 'together' | 'friends' | 'challenges';

export default function Community() {
  const [tab, setTab] = useState<Tab>('feed');
  const withTogether = useFeature('together');
  const withChallenges = useFeature('challenges');
  return (
    <Page top>
      <BrandBar>
        <Button kind="plain" icon="invite" label={tr('Inviter')} style={{ minHeight: 44, paddingVertical: 6 }} onPress={() => router.push('/invite')} />
        <ProfileButton />
      </BrandBar>
      <Txt v="title">{tr('Communauté')}</Txt>
      <WithAccount>
        {(me) => (
          <>
            <MyName me={me} onlyDefault />
            <Segmented<Tab>
              value={tab} onChange={setTab}
              options={[
                { value: 'feed', label: tr('Fil') },
                { value: 'together', label: tr('Ensemble') },
                { value: 'friends', label: tr('Classement') },
                ...(withChallenges ? [{ value: 'challenges' as const, label: tr('Défis') }] : []),
              ]}
            />
            {tab === 'feed' ? <Feed me={me} /> : tab === 'together' ? <>{withTogether ? <Together me={me} /> : null}<Places /></> : tab === 'friends' ? <Friends me={me} /> : <Challenges me={me} />}
          </>
        )}
      </WithAccount>
    </Page>
  );
}

function Feed({ me }: { me: string }) {
  const [scope, setScope] = useState<'all' | 'following'>('all');
  const { data, setData, error, reload } = useLoad(() => fetchFeed(me, { scope }), `${me} ${scope}`);
  const [more, setMore] = useState(false);
  const patch = (id: string, next: Post | null) =>
    setData((list) => list && list.flatMap((p) => (p.id === id ? (next ? [next] : []) : [p])));

  return (
    <>
      <Row style={{ flexWrap: 'wrap' }}>
        <Chip label={tr('Tout le monde')} on={scope === 'all'} onPress={() => setScope('all')} />
        <Chip label={tr('Mes abonnements')} on={scope === 'following'} onPress={() => setScope('following')} />
      </Row>
      <Button icon="plus" label={tr('Publier')} onPress={() => router.push('/post-new')} />
      {error && !data ? <Failed text={error} retry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {data?.length === 0 ? (
        <Empty
          title={scope === 'all' ? tr('Ouvre le bal') : tr('Rien pour l’instant')}
          text={scope === 'all' ? tr('Personne n’a encore publié. Partage ta dernière séance.') : tr('Abonne-toi à d’autres sportifs pour voir leurs séances ici.')}
          action={scope === 'following' ? <Button kind="plain" label={tr('Trouver des amis')} onPress={() => router.push('/people')} /> : undefined}
        />
      ) : null}
      {data?.map((p) => (
        <PostCard key={p.id} post={p} me={me} onChange={(n) => patch(p.id, n)} onGone={() => { patch(p.id, null); void reload(); }} />
      ))}
      {data && data.length >= PAGE && data.length % PAGE === 0 ? (
        <Button
          kind="plain" label={tr('Voir plus')} busy={more}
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

function Together({ me }: { me: string }) {
  const now = useNow(60000);
  const today = dayKey(now);
  const { data, error, reload } = useLoad(async () => {
    const [cheers, ropes, duels, lives, relays] = await Promise.all([fetchCheers(me), fetchRopes(me), fetchDuels(), fetchLives(), fetchRelays()]);
    return { cheers, ropes, duels, lives, relays };
  }, me);
  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  const rope = data.ropes.find((r) => r.joined);
  const invited = data.ropes.some((r) => !r.joined);
  const duels = data.duels.filter((d) => d.status === 'pending' || (d.status === 'active' && duelLeft(d, today) >= -7));
  const legs = data.relays.flatMap((r) => {
    const leg = r.legs.find((l) => l.runner?.id === me);
    return leg && leg.status !== 'declined' ? [{ r, leg }] : [];
  });
  return (
    <>
      {data.cheers.length ? (
        <Card>
          <Txt v="heading">{tr('On pense à toi')}</Txt>
          {data.cheers.slice(0, 3).map((x) => (
            <ListRow key={x.id} title={cheerText(x.message)} subtitle={`${x.from.display_name}, ${ago(Date.parse(x.created_at), now)}`} left={<Avatar person={x.from} size={38} />} />
          ))}
        </Card>
      ) : null}
      <Card style={{ paddingVertical: 8 }}>
        <ListRow
          title={rope ? rope.name : tr('La cordée')} left={<Disc icon="mountain" />} onPress={() => router.push('/rope')}
          subtitle={rope ? tr('{0} % de la montée, à {1}', climb(rope.members).pct, plural(rope.members.filter((m) => m.joined).length, 'personne')) : invited ? tr('Tu as une invitation') : tr('Chacun son objectif, un seul sommet')}
        />
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="heading">{tr('Séance à deux')}</Txt>
          <Button kind="plain" label={tr('Inviter')} style={{ minHeight: 40, paddingVertical: 6 }} onPress={() => router.push('/live/new')} />
        </Row>
        {data.lives.map((l) => {
          const other = l.host.id === me ? l.guest : l.host;
          return (
            <ListRow
              key={l.id} title={tr('Avec {0}', other.display_name)} left={<Avatar person={other} size={38} />}
              subtitle={l.status === 'open' ? tr('En cours') : l.guest.id === me ? tr('T’attend maintenant') : tr('Invitation envoyée')}
              onPress={() => router.push({ pathname: '/live/[id]', params: { id: l.id } })}
            />
          );
        })}
        {data.lives.length ? null : <Txt c="muted">{tr('Chacun dans sa salle, avec les mêmes temps de repos.')}</Txt>}
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="heading">{tr('Duels équitables')}</Txt>
          <Button kind="plain" label={tr('Défier')} style={{ minHeight: 40, paddingVertical: 6 }} onPress={() => router.push('/duel/new')} />
        </Row>
        {duels.map((d) => {
          const other = d.challenger.id === me ? d.opponent : d.challenger;
          const left = duelLeft(d, today);
          return (
            <ListRow
              key={d.id} title={`${other.display_name}, ${exerciseInline(d.exercise_id)}`} left={<Avatar person={other} size={38} />}
              subtitle={d.status === 'pending' ? (d.opponent.id === me ? tr('Te défie : à toi de répondre') : tr('En attente de sa réponse')) : left < 0 ? tr('Terminé, vois le résultat') : left ? tr('Encore {0}', plural(left, 'jour')) : tr('Dernier jour')}
              onPress={() => router.push({ pathname: '/duel/[id]', params: { id: d.id } })}
            />
          );
        })}
        {duels.length ? null : <Txt c="muted">{tr('On compare les progrès, pas les kilos : tout le monde peut gagner.')}</Txt>}
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="heading">{tr('Relais')}</Txt>
          <Button kind="plain" label={tr('Lancer')} style={{ minHeight: 40, paddingVertical: 6 }} onPress={() => router.push('/relay/new')} />
        </Row>
        {legs.map(({ r, leg }) => (
          <ListRow
            key={r.id} title={r.title} left={<Disc icon="swap" />} onPress={() => router.push({ pathname: '/relay/[id]', params: { id: r.id } })}
            subtitle={leg.status === 'offered' ? tr('{0} te le transmet', leg.passer?.display_name ?? tr('Un ami')) : leg.status === 'done' ? tr('Transmis') : tr('Semaine {0} sur {1}', Math.min(r.weeks, relayWeek(leg, today)), r.weeks)}
          />
        ))}
        {legs.length ? null : <Txt c="muted">{tr('Un programme qui passe d’ami en ami, avec un conseil à chaque fois.')}</Txt>}
      </Card>
    </>
  );
}

const Places = () => (
  <Card style={{ paddingVertical: 8 }}>
    <ListRow title={tr('Ma salle')} subtitle={tr('Les gens d’ici, et quelqu’un pour t’assurer')} left={<Disc icon="pin" />} onPress={() => router.push('/gym')} />
    <ListRow title={tr('Mon cercle')} subtitle={tr('Dix personnes, le même objectif')} left={<Disc icon="community" />} onPress={() => router.push('/circle')} />
  </Card>
);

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
      <Button icon="invite" label={tr('Inviter des amis')} onPress={() => router.push('/invite')} />
      <Button kind="plain" icon="search" label={tr('Trouver des amis')} onPress={() => router.push('/people')} />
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
          value={tr('{0} XP', num(r.xp))} sub={plural(r.sessions, 'séance')}
        />
      ))}
      <Txt v="small" c="muted">
        {data.length > 1
          ? reset
          : tr('Personne d’autre pour l’instant. Vous apparaissez ici dès que vous vous abonnez l’un à l’autre.')}
      </Txt>
    </Card>
  );
}

function Challenges({ me }: { me: string }) {
  const { data, error, reload } = useLoad(() => fetchChallenges(me, dayKey(Date.now())), me);
  const row = (c: Challenge) => (
    <ListRow
      key={c.id} title={c.title}
      subtitle={tr('{0} avant le {1}, {2}', metricText(c.metric, c.target), dayLabel(c.ends_on), plural(c.members, 'participant'))}
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: c.id } })}
    />
  );
  const mine = data?.filter((c) => c.joined) ?? [];
  const others = data?.filter((c) => !c.joined) ?? [];
  return (
    <>
      <Button icon="plus" label={tr('Lancer un défi')} onPress={() => router.push('/challenge-new')} />
      {error && !data ? <Failed text={error} retry={reload} /> : null}
      {!data && !error ? <Loading /> : null}
      {mine.length ? <Card><Txt v="heading">{tr('Mes défis')}</Txt>{mine.map(row)}</Card> : null}
      {others.length ? <Card><Txt v="heading">{tr('À rejoindre')}</Txt>{others.map(row)}</Card> : null}
      {data?.length === 0 ? <Empty title={tr('Aucun défi en cours')} text={tr('Lance le premier : un nombre de séances, un volume ou un temps d’entraînement à atteindre ensemble.')} /> : null}
    </>
  );
}
