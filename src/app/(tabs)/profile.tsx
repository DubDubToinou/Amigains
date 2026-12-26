import { router } from 'expo-router';
import { View } from 'react-native';

import { useAuth } from '@/lib/auth';
import { dateLabel, duration, plural, volumeLabel } from '@/lib/format';
import { weeklyVolume, workoutVolume } from '@/lib/workout';
import { useStore } from '@/store/store';
import { Bars } from '@/ui/charts';
import { Wallet } from '@/ui/game';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Empty, IconButton, ListRow, Page, Row, Txt } from '@/ui/kit';

export default function ProfileTab() {
  const p = useProgress();
  const now = useNow(60000);
  const workouts = useStore((s) => s.workouts);
  const { session } = useAuth();
  const total = workouts.reduce((n, w) => n + workoutVolume(w), 0);
  const time = workouts.reduce((n, w) => n + w.endedAt - w.startedAt, 0);
  const weeks = weeklyVolume(workouts, 8, now);

  return (
    <Page top>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="title">Profil</Txt>
        <IconButton icon="settings" label="Réglages" onPress={() => router.push('/settings')} />
      </Row>
      <Card>
        <Wallet streak={p.streak} coins={p.coins} level={p.level} />
        <Button kind="plain" icon="medal" label={`Récompenses et badges (${p.badges.filter((b) => b.done).length})`} onPress={() => router.push('/rewards')} />
      </Card>
      {workouts.length ? (
        <>
          <Card>
            <Row style={{ alignItems: 'flex-start' }}>
              {[
                [String(workouts.length), workouts.length > 1 ? 'Séances' : 'Séance'],
                [duration(time), 'Entraînement'],
                [volumeLabel(total), 'Soulevés'],
              ].map(([v, l]) => (
                <View key={l} style={{ flexGrow: 1 }}>
                  <Txt v="title">{v}</Txt>
                  <Txt v="small" c="muted">{l}</Txt>
                </View>
              ))}
            </Row>
          </Card>
          <Card>
            <Bars
              title="Volume par semaine"
              data={weeks.map((w) => ({
                key: String(w.start), value: w.volume, label: dateLabel(w.start).slice(5),
                detail: `Semaine du ${dateLabel(w.start).slice(5)} : ${volumeLabel(w.volume)}`,
              }))}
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
            {workouts.length > 3 ? <Button kind="plain" label={`Voir ${plural(workouts.length, 'séance')}`} onPress={() => router.push('/history')} /> : null}
          </Card>
        </>
      ) : (
        <Empty title="Ton historique commence ici" text="Après ta première séance, tu verras tes totaux et ton volume par semaine." />
      )}
      <Button
        kind="plain" icon="profile" label={session ? 'Mon profil public' : 'Se connecter'}
        onPress={() => session ? router.push({ pathname: '/user/[id]', params: { id: session.user.id } }) : router.push('/sign-in')}
      />
    </Page>
  );
}
