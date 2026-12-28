import { router, Stack } from 'expo-router';

import { LANGUAGES, savedName, tr, type LanguageChoice } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { dateLabel, duration, plural } from '@/lib/format';
import type { ThemeChoice } from '@/lib/types';
import { updateSettings, useStore } from '@/store/store';
import { branded } from '@/ui/brand';
import { Wallet } from '@/ui/game';
import { useProgress } from '@/ui/hooks';
import { Button, Card, Chip, IconButton, ListRow, Page, Row, Txt } from '@/ui/kit';
import { MyFace } from '@/ui/my-face';
import { MyName } from '@/ui/my-name';

const THEMES: { value: ThemeChoice; label: () => string }[] = [
  { value: 'auto', label: () => tr('Celui du téléphone') },
  { value: 'light', label: () => tr('Clair') },
  { value: 'dark', label: () => tr('Sombre') },
];

export default function ProfileScreen() {
  const p = useProgress();
  const workouts = useStore((s) => s.workouts);
  const { session } = useAuth();
  const language = useStore((s) => s.settings.language);
  const theme = useStore((s) => s.settings.theme);
  return (
    <Page>
      <Stack.Screen
        options={branded(tr('Profil'), <IconButton icon="settings" label={tr('Réglages')} onPress={() => router.push('/settings')} />)}
      />
      <MyFace />
      {session ? <MyName me={session.user.id} /> : null}
      <Card>
        <Wallet streak={p.streak} coins={p.coins} level={p.level} />
        <Button
          kind="plain" icon="medal" label={tr('Récompenses et badges ({0})', p.badges.filter((b) => b.done).length)}
          onPress={() => router.push('/rewards')}
        />
      </Card>
      <Card>
        <Txt v="heading">{tr('Dernières séances')}</Txt>
        {workouts.slice(0, 3).map((w) => (
          <ListRow
            key={w.id} title={savedName(w.title)} subtitle={`${dateLabel(w.startedAt)}, ${duration(w.endedAt - w.startedAt)}`}
            onPress={() => router.push({ pathname: '/workout/[id]', params: { id: w.id } })}
          />
        ))}
        {workouts.length ? null : <Txt c="muted">{tr('Tes séances terminées apparaîtront ici.')}</Txt>}
        {workouts.length > 3 ? (
          <Button kind="plain" label={tr('Voir {0}', plural(workouts.length, 'séance'))} onPress={() => router.push('/history')} />
        ) : null}
      </Card>
      <Card>
        <Txt v="heading">{tr('Thème')}</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {THEMES.map((x) => (
            <Chip key={x.value} label={x.label()} on={x.value === theme} onPress={() => updateSettings({ theme: x.value })} />
          ))}
        </Row>
      </Card>
      <Card>
        <Txt v="heading">{tr('Langue')}</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {(['auto', ...Object.keys(LANGUAGES)] as LanguageChoice[]).map((x) => (
            <Chip key={x} label={x === 'auto' ? tr('Celle du téléphone') : LANGUAGES[x]} on={x === language} onPress={() => updateSettings({ language: x })} />
          ))}
        </Row>
      </Card>
      <Button
        kind="plain" icon="profile" label={session ? tr('Mon profil public') : tr('Se connecter')}
        onPress={() => (session ? router.push({ pathname: '/user/[id]', params: { id: session.user.id } }) : router.push('/sign-in'))}
      />
    </Page>
  );
}
