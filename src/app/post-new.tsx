import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { tr } from '@/i18n';
import { createPost, type Audience } from '@/lib/community';
import { dateLabel } from '@/lib/format';
import { shareable } from '@/lib/share';
import { useStore } from '@/store/store';
import { Choice } from '@/ui/blocks';
import { Button, Card, Field, ListRow, Page, Txt } from '@/ui/kit';
import { attempt, SharedWorkoutView, WithAccount } from '@/ui/social';

export default function PostNew() {
  const params = useLocalSearchParams<{ workout?: string; photo?: string }>();
  const workouts = useStore((s) => s.workouts);
  const [picked, setPicked] = useState(params.workout ?? null);
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState(params.photo ?? null);
  // Une photo de soi part d'abord aux amis : l'ouvrir à tous est un choix à faire.
  const [audience, setAudience] = useState<Audience>(params.photo ? 'friends' : 'all');
  const [busy, setBusy] = useState(false);
  const w = workouts.find((x) => x.id === picked);
  return (
    <Page>
      <WithAccount>
        {(me) => (
          <>
            <Field label={tr('Ton message')} placeholder={tr('Comment s’est passée ta séance ?')} value={body} onChangeText={setBody}
              multiline maxLength={1000} style={{ minHeight: 100, textAlignVertical: 'top' }} />
            {photo ? (
              <>
                <Image source={{ uri: photo }} style={{ width: '100%', aspectRatio: 4 / 5, borderRadius: 14 }} contentFit="contain" accessibilityLabel={tr('Photo à publier')} />
                <Button kind="plain" label={tr('Retirer la photo')} onPress={() => setPhoto(null)} />
              </>
            ) : null}
            {w ? (
              <>
                <SharedWorkoutView w={shareable(w)} />
                <Button kind="plain" label={tr('Retirer la séance')} onPress={() => setPicked(null)} />
              </>
            ) : workouts.length ? (
              <Card>
                <Txt v="heading">{tr('Joindre une séance')}</Txt>
                {workouts.slice(0, 5).map((x) => (
                  <ListRow key={x.id} title={x.title} subtitle={dateLabel(x.startedAt)} onPress={() => setPicked(x.id)} />
                ))}
              </Card>
            ) : null}
            <Card>
              <Choice
                label={tr('Qui peut la voir ?')} value={audience} onChange={setAudience}
                options={[{ value: 'friends', label: tr('Mes amis') }, { value: 'all', label: tr('Tout le monde') }]}
              />
              <Txt v="small" c="muted">
                {audience === 'friends' ? tr('Seulement les personnes que tu suis et qui te suivent.') : tr('Toutes les personnes connectées, sauf celles que tu as bloquées.')}
                {photo ? tr(' La photo est envoyée en ligne quand tu publies, et effacée si tu supprimes la publication.') : ''}
              </Txt>
            </Card>
            <Button
              label={tr('Publier')} busy={busy} disabled={!body.trim() && !w && !photo}
              onPress={async () => {
                setBusy(true);
                if (await attempt(() => createPost(me, { body, workout: w ? shareable(w) : null, photoUri: photo, audience }))) router.dismissTo('/community');
                setBusy(false);
              }}
            />
          </>
        )}
      </WithAccount>
    </Page>
  );
}
