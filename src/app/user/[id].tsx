import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';

import { tr } from '@/i18n';
import { fetchFeed, fetchProfile, setFollow } from '@/lib/community';
import { plural } from '@/lib/format';
import { refreshFace, useFace } from '@/lib/looks';
import { AvatarStage } from '@/ui/avatar';
import { useLoad } from '@/ui/hooks';
import { Button, Card, Empty, IconButton, Loading, Page, Row, Txt } from '@/ui/kit';
import { attempt, Avatar, PostCard, SafetyMenu, WithAccount } from '@/ui/social';

export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Page><WithAccount>{(me) => <User id={id} me={me} />}</WithAccount></Page>;
}

function User({ id, me }: { id: string; me: string }) {
  const [menu, setMenu] = useState(false);
  const face = useFace(id);
  const { data, setData, error, reload } = useLoad(async () => {
    refreshFace(id);
    const [who, posts] = await Promise.all([fetchProfile(id, me), fetchFeed(me, { author: id })]);
    return { who, posts };
  }, `${id} ${me}`);
  if (!data) return error ? <Empty title={tr('Chargement impossible')} text={error} /> : <Loading />;
  const { who, posts } = data;
  if (!who) return <Empty title={tr('Profil indisponible')} text={tr('Ce compte n’existe plus ou n’est pas visible.')} />;
  const p = who.profile;
  const mine = id === me;
  return (
    <>
      {face?.kind === 'avatar' ? <AvatarStage look={face.look} height={360} label={tr('Avatar de {0}', p.display_name)} /> : null}
      <Card>
        <Row>
          {face?.kind === 'avatar' ? null : <Avatar person={p} size={face ? 96 : 60} />}
          <View style={{ flex: 1 }}>
            <Txt v="title">{p.display_name}</Txt>
            <Txt c="muted">@{p.username}</Txt>
          </View>
          {mine ? null : <IconButton icon="more" label={tr('Signaler ou bloquer')} onPress={() => setMenu(!menu)} />}
        </Row>
        {menu ? <SafetyMenu type="profile" id={id} authorId={id} onHidden={() => router.back()} /> : null}
        {p.bio ? <Txt>{p.bio}</Txt> : null}
        <Txt v="small" c="muted">
          {plural(who.followers, 'abonné')}, {plural(who.following, 'abonnement')}
          {who.followed && who.followsMe ? tr('. Vous êtes amis') : who.followsMe ? tr('. Te suit déjà') : ''}
        </Txt>
        {p.instagram ? (
          <Button
            kind="plain" label={tr('Instagram : @{0}', p.instagram)}
            onPress={() => WebBrowser.openBrowserAsync(`https://www.instagram.com/${encodeURIComponent(p.instagram!)}/`)}
          />
        ) : null}
        {mine ? (
          <>
            <Button kind="plain" label={tr('Avatar ou photo de profil')} onPress={() => router.push('/profile')} />
            <Button kind="plain" label={tr('Modifier mon profil')} onPress={() => router.push('/profile-edit')} />
          </>
        ) : (
          <Button
            kind={who.followed ? 'plain' : 'primary'} label={who.followed ? tr('Se désabonner') : tr('S’abonner')}
            onPress={async () => {
              if (await attempt(() => setFollow(id, me, !who.followed))) await reload();
            }}
          />
        )}
      </Card>
      {posts.length ? null : <Txt c="muted">{tr('Aucune publication pour l’instant.')}</Txt>}
      {posts.map((x) => (
        <PostCard
          key={x.id} post={x} me={me}
          onChange={(n) => setData({ who, posts: posts.map((y) => (y.id === n.id ? n : y)) })}
          onGone={() => setData({ who, posts: posts.filter((y) => y.id !== x.id) })}
        />
      ))}
    </>
  );
}
