import { router, Stack } from 'expo-router';

import { useAuth } from '@/lib/auth';
import { dateLabel, duration, plural } from '@/lib/format';
import { useStore } from '@/store/store';
import { Wallet } from '@/ui/game';
import { useProgress } from '@/ui/hooks';
import { Button, Card, IconButton, ListRow, Page, Txt } from '@/ui/kit';
import { MyFace } from '@/ui/my-face';

export default function ProfileScreen() {
  const p = useProgress();
  const workouts = useStore((s) => s.workouts);
  const { session } = useAuth();
  return (
    <Page>
      <Stack.Screen
        options={{ headerRight: () => <IconButton icon="settings" label="Réglages" onPress={() => router.push('/settings')} /> }}
      />
      <MyFace />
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
