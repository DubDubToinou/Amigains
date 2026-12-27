import { router, Stack } from 'expo-router';
import { View } from 'react-native';

import { DEFAULT_LOOK } from '@/data/avatar';
import { useAuth } from '@/lib/auth';
import { dateLabel, duration, plural } from '@/lib/format';
import { useStore } from '@/store/store';
import { AvatarStage } from '@/ui/avatar';
import { Wallet } from '@/ui/game';
import { useProgress } from '@/ui/hooks';
import { Button, Card, IconButton, ListRow, Page, Txt } from '@/ui/kit';

export default function ProfileScreen() {
  const p = useProgress();
  const workouts = useStore((s) => s.workouts);
  const look = useStore((s) => s.look);
  const { session } = useAuth();
  return (
    <Page>
      <Stack.Screen
        options={{ headerRight: () => <IconButton icon="settings" label="Réglages" onPress={() => router.push('/settings')} /> }}
      />
      {look ? (
        <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
          <AvatarStage look={look} height={330} round={0} label="Mon avatar" />
          <View style={{ padding: 16 }}><Button icon="swap" kind="plain" label="Changer mon avatar" onPress={() => router.push('/avatar')} /></View>
        </Card>
      ) : (
        <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
          <AvatarStage look={DEFAULT_LOOK} height={240} round={0} label="Exemple d’avatar" />
          <View style={{ padding: 16, gap: 12 }}>
            <Txt v="heading">Crée ton avatar</Txt>
            <Txt c="muted">Carrure, coiffure, barbe, tenue : il te représente partout dans l’application.</Txt>
            <Button icon="plus" label="Créer mon avatar" onPress={() => router.push('/avatar')} />
          </View>
        </Card>
      )}
      <Card>
        <Wallet streak={p.streak} coins={p.coins} level={p.level} />
        <Button
          kind="plain" icon="medal" label={`Récompenses et badges (${p.badges.filter((b) => b.done).length})`}
          onPress={() => router.push('/rewards')}
        />
      </Card>
      <Card>
        <Txt v="heading">Dernières séances</Txt>
        {workouts.slice(0, 3).map((w) => (
          <ListRow
            key={w.id} title={w.title} subtitle={`${dateLabel(w.startedAt)}, ${duration(w.endedAt - w.startedAt)}`}
            onPress={() => router.push({ pathname: '/workout/[id]', params: { id: w.id } })}
          />
        ))}
        {workouts.length ? null : <Txt c="muted">Tes séances terminées apparaîtront ici.</Txt>}
        {workouts.length > 3 ? (
          <Button kind="plain" label={`Voir ${plural(workouts.length, 'séance')}`} onPress={() => router.push('/history')} />
        ) : null}
      </Card>
      <Button
        kind="plain" icon="profile" label={session ? 'Mon profil public' : 'Se connecter'}
        onPress={() => (session ? router.push({ pathname: '/user/[id]', params: { id: session.user.id } }) : router.push('/sign-in'))}
      />
    </Page>
  );
}
