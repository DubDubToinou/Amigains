import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import { tr } from '@/i18n';
import { dayKey, dayLabel } from '@/lib/format';
import { newId } from '@/lib/id';
import { keepPhoto, photoUri } from '@/lib/photo-files';
import type { Pose } from '@/lib/types';
import { addPhoto, useStore } from '@/store/store';
import { Silhouette } from '@/ui/body';
import { notice } from '@/ui/dialogs';
import { Button, Chip, Empty, Page, Row, Txt } from '@/ui/kit';

import { POSES } from './index';

const HEIGHT = 470;

export default function NewPhoto() {
  const photos = useStore((s) => s.photos);
  const [permission, ask] = useCameraPermissions();
  const [pose, setPose] = useState<Pose>('face');
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [timer, setTimer] = useState(false);
  const [count, setCount] = useState<number | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const camera = useRef<CameraView>(null);
  const last = photos.filter((p) => p.pose === pose).sort((a, b) => a.date.localeCompare(b.date)).at(-1);

  const take = async () => {
    setBusy(true);
    try {
      const p = await camera.current?.takePictureAsync({ quality: 0.85, exif: false });
      if (p) setShot(p.uri);
    } catch {
      notice(tr('Photo impossible'), tr('La caméra n’a pas répondu. Réessaie.'));
    }
    setBusy(false);
  };

  useEffect(() => {
    if (count === null) return;
    const t = setTimeout(() => {
      if (count > 1) return setCount(count - 1);
      setCount(null);
      void take();
    }, 1000);
    return () => clearTimeout(t);
  }, [count]);

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });
    if (!r.canceled) setShot(r.assets[0].uri);
  };
  const keep = async () => {
    if (!shot) return;
    setBusy(true);
    try {
      const id = newId();
      addPhoto({ id, date: dayKey(Date.now()), pose, file: await keepPhoto(id, shot) });
      router.back();
    } catch {
      notice(tr('Enregistrement impossible'), tr('Vérifie qu’il reste de la place sur ton téléphone.'));
      setBusy(false);
    }
  };

  const frame = { height: HEIGHT, borderRadius: 14, overflow: 'hidden' as const, backgroundColor: '#0C2118' };
  return (
    <Page>
      <Row style={{ flexWrap: 'wrap' }}>
        {POSES.map((p) => <Chip key={p.value} label={p.label} on={p.value === pose} onPress={() => setPose(p.value)} />)}
      </Row>
      {shot ? (
        <>
          <View style={frame}><Image source={{ uri: shot }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel={tr('Photo prise')} /></View>
          <Button label={tr('Garder cette photo')} icon="check" busy={busy} onPress={keep} />
          <Button kind="plain" label={tr('Recommencer')} onPress={() => setShot(null)} />
        </>
      ) : permission?.granted ? (
        <>
          <View style={frame}>
            <CameraView ref={camera} style={{ flex: 1 }} facing={facing} mirror={false} />
            <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
              {last ? (
                <Image source={{ uri: photoUri(last.file) }} style={{ width: '100%', height: '100%', opacity: 0.32 }} contentFit="cover" accessibilityElementsHidden />
              ) : pose === 'profil' ? null : (
                <Silhouette back={pose === 'dos'} width={190} color={() => 'none'} outline="#6DF5B4" />
              )}
              {count === null ? null : <Txt v="hero" style={{ position: 'absolute', color: '#FFFFFF', fontSize: 110, lineHeight: 120 }}>{count}</Txt>}
            </View>
            <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12, borderRadius: 12, padding: 10, backgroundColor: '#06140E' }}>
              <Txt v="label" style={{ color: '#EDF7F1', textAlign: 'center' }}>
                {last ? tr('Place-toi dans ta photo du {0}', dayLabel(last.date)) : pose === 'profil' ? tr('Tiens-toi droit, bras le long du corps') : tr('Place-toi dans la silhouette')}
              </Txt>
            </View>
          </View>
          <Button
            label={count === null ? tr('Prendre la photo') : tr('Tiens la pose')} icon="camera" busy={busy} disabled={count !== null}
            onPress={() => (timer ? setCount(5) : take())}
          />
          <Row style={{ flexWrap: 'wrap' }}>
            <Chip label={tr('Minuteur 5 s')} on={timer} onPress={() => setTimer(!timer)} />
            <Chip label={facing === 'front' ? tr('Caméra avant') : tr('Caméra arrière')} on={false} onPress={() => setFacing(facing === 'front' ? 'back' : 'front')} />
          </Row>
        </>
      ) : (
        <Empty
          title={tr('Autorise la caméra')} text={tr('Elle ne sert que sur cet écran, quand tu prends une photo.')}
          action={
            <Button
              label={permission?.canAskAgain === false ? tr('Ouvrir les réglages') : tr('Autoriser')}
              onPress={() => (permission?.canAskAgain === false ? Linking.openSettings() : ask())}
            />
          }
        />
      )}
      {shot ? null : <Button kind="plain" icon="image" label={tr('Choisir une photo existante')} onPress={pick} />}
    </Page>
  );
}
