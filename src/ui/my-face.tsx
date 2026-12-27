import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import { DEFAULT_LOOK } from '@/data/avatar';
import { tr } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { useMyFace } from '@/lib/looks';
import { choosePortrait, linkedPhotos, removePortrait } from '@/lib/portrait';
import { setAvatarOn, setFacePublic, shownKind, useStore } from '@/store/store';

import { AvatarStage } from './avatar';
import { Disc } from './blocks';
import { notice } from './dialogs';
import { Button, Card, ListRow } from './kit';
import { FaceDisc } from './social';
import { useColors } from './theme';

/** Ce qui me représente : mon avatar s'il est activé, sinon une photo de profil. */
export function MyFace() {
  const c = useColors();
  const { session } = useAuth();
  const look = useStore((s) => s.look);
  const avatarOn = useStore((s) => s.avatarOn);
  const portrait = useStore((s) => s.portrait);
  const lookPublic = useStore((s) => s.lookPublic);
  const portraitPublic = useStore((s) => s.portraitPublic);
  const face = useMyFace();
  const [busy, setBusy] = useState<string | null>(null);
  const kind = shownKind({ look, avatarOn, portrait });
  const open = kind === 'photo' ? portraitPublic : lookPublic;

  const take = async (from: string, uris: () => Promise<string[]>, failure: string) => {
    setBusy(from);
    try {
      const list = await uris();
      if (list.length) await choosePortrait(list);
    } catch {
      notice(tr('Photo impossible'), failure);
    }
    setBusy(null);
  };
  const pick = () => take('galerie', async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
    return r.canceled ? [] : [r.assets[0].uri];
  }, tr('Cette image n’a pas pu être lue. Essaie avec une autre.'));

  return (
    <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
      {avatarOn ? <AvatarStage look={look ?? DEFAULT_LOOK} height={look ? 330 : 240} round={0} label={look ? tr('Mon avatar') : tr('Exemple d’avatar')} /> : (
        <View style={{ alignItems: 'center', paddingTop: 20 }}>
          {face ? <FaceDisc face={face} size={132} /> : <Disc icon="profile" size={132} />}
        </View>
      )}
      <View style={{ padding: 16, gap: 12 }}>
        <ListRow
          title={tr('Utiliser un avatar')} subtitle={avatarOn ? tr('Il te représente dans toute l’application') : tr('Désactivé : ta photo de profil le remplace')}
          right={<Switch accessibilityLabel={tr('Utiliser un avatar')} value={avatarOn} onValueChange={setAvatarOn} trackColor={{ true: c.accent }} />}
        />
        {avatarOn ? (
          <Button icon={look ? 'swap' : 'plus'} kind={look ? 'plain' : 'primary'} label={look ? tr('Changer mon avatar') : tr('Créer mon avatar')} onPress={() => router.push('/avatar')} />
        ) : (
          <>
            <Button icon="image" kind={portrait ? 'plain' : 'primary'} label={tr('Choisir dans ma galerie')} busy={busy === 'galerie'} disabled={!!busy} onPress={pick} />
            {linkedPhotos(session?.user).map((x) => (
              <Button
                key={x.network} kind="plain" label={tr('Prendre ma photo {0}', x.network)} busy={busy === x.network} disabled={!!busy}
                onPress={() => take(x.network, async () => x.urls, tr('{0} n’a pas donné ta photo. Reconnecte-toi avec {0}, ou choisis-la dans ta galerie.', x.network))}
              />
            ))}
            {portrait ? <Button kind="danger" label={tr('Retirer ma photo')} disabled={!!busy} onPress={removePortrait} /> : null}
          </>
        )}
        {session && kind ? (
          <ListRow
            title={kind === 'photo' ? tr('Photo visible par tous') : tr('Avatar visible par tous')}
            subtitle={!open ? tr('Seulement tes amis. Les autres voient ton initiale') : kind === 'photo' ? tr('Toute la communauté peut la voir') : tr('Toute la communauté peut le voir')}
            right={<Switch accessibilityLabel={tr('Visible par tous')} value={open} onValueChange={setFacePublic} trackColor={{ true: c.accent }} />}
          />
        ) : null}
      </View>
    </Card>
  );
}
