import { Image } from 'expo-image';
import { router } from 'expo-router';
import { View } from 'react-native';

import { localized, tr } from '@/i18n';
import { dayKey, dayLabel } from '@/lib/format';
import { dropPhoto, photoUri } from '@/lib/photo-files';
import type { Pose } from '@/lib/types';
import { removePhoto, useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import { useNow } from '@/ui/hooks';
import { Button, Card, Empty, IconButton, Page, Row, Txt } from '@/ui/kit';

export const POSES: { value: Pose; label: string }[] = localized([
  { value: 'face', label: 'Face' }, { value: 'profil', label: 'Profil' }, { value: 'dos', label: 'Dos' },
], ['label']);

export default function Photos() {
  const photos = useStore((s) => s.photos);
  const month = dayKey(useNow(60000)).slice(0, 7);
  const list = [...photos].sort((a, b) => b.date.localeCompare(a.date));
  const done = photos.some((p) => p.date.startsWith(month));
  const comparable = POSES.some((x) => new Set(photos.filter((p) => p.pose === x.value).map((p) => p.date)).size > 1);
  return (
    <Page>
      <Txt v="title">{tr('Tes photos')}</Txt>
      <Txt c="muted">{tr('Une par mois, même pose, même endroit. C’est là qu’on voit la différence.')}</Txt>
      <Button icon="camera" kind={done ? 'plain' : 'primary'} label={done ? tr('Reprendre une photo') : tr('Ma photo du mois')} onPress={() => router.push('/photos/new')} />
      {comparable ? <Button kind={done ? 'primary' : 'plain'} icon="swap" label={tr('Comparer avant et après')} onPress={() => router.push('/photos/compare')} /> : null}
      {list.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {list.map((p) => (
            <Card key={p.id} style={{ width: '47%', flexGrow: 1, padding: 8, gap: 4 }}>
              <Image source={{ uri: photoUri(p.file) }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 10 }} contentFit="cover" accessibilityLabel={tr('Photo du {0}', dayLabel(p.date))} />
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Txt v="label">{dayLabel(p.date)}</Txt>
                  <Txt v="small" c="muted">{POSES.find((x) => x.value === p.pose)!.label}</Txt>
                </View>
                <IconButton
                  icon="trash" size={18} label={tr('Supprimer la photo')}
                  onPress={async () => {
                    if (!(await confirm(tr('Supprimer cette photo ?'), tr('Elle sera effacée de l’application pour de bon.'), tr('Supprimer'), 'danger'))) return;
                    removePhoto(p.id);
                    dropPhoto(p.file);
                  }}
                />
              </Row>
            </Card>
          ))}
        </View>
      ) : (
        <Empty title={tr('Ta première photo sert de repère')} text={tr('Le mois prochain, sa silhouette s’affichera à l’écran pour reprendre exactement la même pose.')} />
      )}
      <Info
        icon="lock" color="gold" title={tr('Rien que pour toi')}
        text={tr('Tes photos sont rangées dans l’application, pas dans ta galerie. Elles ne partent jamais en ligne sans ton accord, une par une. Seule la sauvegarde de ton téléphone, si tu l’as activée, peut les inclure.')}
      />
    </Page>
  );
}
