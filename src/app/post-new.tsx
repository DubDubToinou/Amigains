import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { createPost } from '@/lib/community';
import { dateLabel } from '@/lib/format';
import { shareable } from '@/lib/share';
import { useStore } from '@/store/store';
import { Button, Card, Field, ListRow, Page, Txt } from '@/ui/kit';
import { attempt, SharedWorkoutView, WithAccount } from '@/ui/social';

export default function PostNew() {
  const params = useLocalSearchParams<{ workout?: string }>();
  const workouts = useStore((s) => s.workouts);
  const [picked, setPicked] = useState(params.workout ?? null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const w = workouts.find((x) => x.id === picked);
  return (
    <Page>
      <WithAccount>
        {() => (
          <>
            <Field label="Ton message" placeholder="Comment s’est passée ta séance ?" value={body} onChangeText={setBody}
              multiline maxLength={1000} style={{ minHeight: 100, textAlignVertical: 'top' }} />
            {w ? (
              <>
                <SharedWorkoutView w={shareable(w)} />
                <Button kind="plain" label="Retirer la séance" onPress={() => setPicked(null)} />
              </>
            ) : workouts.length ? (
              <Card>
                <Txt v="heading">Joindre une séance</Txt>
                {workouts.slice(0, 5).map((x) => (
                  <ListRow key={x.id} title={x.title} subtitle={dateLabel(x.startedAt)} onPress={() => setPicked(x.id)} />
                ))}
              </Card>
            ) : null}
            <Txt v="small" c="muted">Visible par toutes les personnes connectées, sauf celles que tu as bloquées.</Txt>
            <Button
              label="Publier" busy={busy} disabled={!body.trim() && !w}
              onPress={async () => {
                setBusy(true);
                if (await attempt(() => createPost(body, w ? shareable(w) : null))) router.dismissTo('/community');
                setBusy(false);
              }}
            />
          </>
        )}
      </WithAccount>
    </Page>
  );
}
