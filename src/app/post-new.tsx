import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, View } from 'react-native';

import { tr } from '@/i18n';
import { createPost, type Audience } from '@/lib/community';
import { dateLabel } from '@/lib/format';
import { MAX_PHOTOS, pickPhotos } from '@/lib/pick-photos';
import { shareable } from '@/lib/share';
import { useStore } from '@/store/store';
import { Choice } from '@/ui/blocks';
import { Button, Card, Field, IconButton, ListRow, Page, Row, Txt } from '@/ui/kit';
import { attempt, SharedWorkoutView, WithAccount } from '@/ui/social';

export default function PostNew() {
  const params = useLocalSearchParams<{ workout?: string; photo?: string }>();
  const workouts = useStore((s) => s.workouts);
  const [picked, setPicked] = useState(params.workout ?? null);
  const [body, setBody] = useState('');
  const [photos, setPhotos] = useState(params.photo ? [params.photo] : []);
  const [picking, setPicking] = useState(false);
  // Une photo de soi part d'abord aux amis : l'ouvrir à tous est un choix à faire.
  const [chosen, setAudience] = useState<Audience | null>(null);
  const audience = chosen ?? (photos.length ? 'friends' : 'all');
  const [busy, setBusy] = useState(false);
  const w = workouts.find((x) => x.id === picked);
  const room = MAX_PHOTOS - photos.length;

  const add = async (camera: boolean) => {
    setPicking(true);
    const more = await pickPhotos(camera, room);
    setPhotos((list) => [...list, ...more].slice(0, MAX_PHOTOS));
    setPicking(false);
  };

  return (
    <Page>
      <WithAccount>
        {(me) => (
          <>
            <Field label={tr('Ton message')} placeholder={tr('Comment s’est passée ta séance ?')} value={body} onChangeText={setBody}
              multiline maxLength={1000} style={{ minHeight: 100, textAlignVertical: 'top' }} />
            {photos.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {photos.map((uri, i) => (
                  <View key={uri} style={{ width: photos.length > 1 ? '48%' : '100%', aspectRatio: 4 / 5, borderRadius: 14, overflow: 'hidden' }}>
                    <Image source={{ uri }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel={tr('Photo à publier')} />
                    <View style={{ position: 'absolute', top: 8, right: 8, borderRadius: 22, backgroundColor: 'rgba(6,20,14,0.72)' }}>
                      <IconButton icon="close" color="#FFFFFF" label={tr('Retirer la photo {0}', i + 1)} onPress={() => setPhotos(photos.filter((x) => x !== uri))} />
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
            {room ? (
              <View style={{ gap: 6 }}>
                <Row>
                  {Platform.OS === 'web' ? null : <Button kind="plain" icon="camera" label={tr('Prendre')} disabled={picking} style={{ flex: 1 }} onPress={() => add(true)} />}
                  <Button kind="plain" icon="image" label={photos.length ? tr('Ajouter des photos') : tr('Ma galerie')} busy={picking} style={{ flex: 1 }} onPress={() => add(false)} />
                </Row>
                <Txt v="small" c="muted">{tr('Jusqu’à {0} photos, envoyées sans le lieu ni la date de prise de vue.', MAX_PHOTOS)}</Txt>
              </View>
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
                {photos.length ? tr(' Tes photos sont envoyées en ligne quand tu publies, et effacées si tu supprimes la publication.') : ''}
              </Txt>
            </Card>
            <Button
              label={tr('Publier')} busy={busy} disabled={picking || (!body.trim() && !w && !photos.length)}
              onPress={async () => {
                setBusy(true);
                if (await attempt(() => createPost(me, { body, workout: w ? shareable(w) : null, photoUris: photos, audience }))) router.dismissTo('/community');
                setBusy(false);
              }}
            />
            <Txt v="small" c="muted" style={{ textAlign: 'center' }}>
              {tr('En publiant, tu t’engages à rester respectueux : ni insulte, ni nudité, ni photo de quelqu’un sans son accord. Une publication signalée peut être retirée.')}
            </Txt>
          </>
        )}
      </WithAccount>
    </Page>
  );
}
