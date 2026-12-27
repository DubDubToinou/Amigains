import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, View } from 'react-native';

import { exerciseName, getExercise, type Zone } from '@/data/catalog';
import { savedName, tr } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { clock, dateLabel, duration, kg, plural, volumeLabel } from '@/lib/format';
import { capture } from '@/lib/share-image';
import { doneSetCount, newRecords, workoutVolume, workSets } from '@/lib/workout';
import { useStore } from '@/store/store';
import { WeekBar } from '@/ui/barbell';
import { Silhouette } from '@/ui/body';
import { notice } from '@/ui/dialogs';
import { Button, Chip, Empty, Page, Row, Txt } from '@/ui/kit';
import { ShareButtons } from '@/ui/share-buttons';
import { dark, heatColor } from '@/ui/theme';

type Style = 'record' | 'seance' | 'zones' | 'rien';

export default function PhotoSession() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const workouts = useStore((s) => s.workouts);
  const w = workouts.find((x) => x.id === id);
  const record = w ? newRecords(w, workouts)[0] : undefined;
  const [style, setStyle] = useState<Style>(record ? 'record' : 'seance');
  const [photo, setPhoto] = useState<string | null>(null);
  const view = useRef<ComponentRef<typeof View>>(null);
  if (!w) return <Page><Empty title={tr('Séance introuvable')} text={tr('Elle a peut-être été supprimée.')} /></Page>;

  const pick = async (camera: boolean) => {
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted)
        return notice(tr('Caméra non autorisée'), tr('Autorise-la pour Amigains dans les réglages du téléphone.'));
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 };
      const r = await (camera ? ImagePicker.launchCameraAsync(options) : ImagePicker.launchImageLibraryAsync(options));
      if (!r.canceled) setPhoto(r.assets[0].uri);
    } catch {
      notice(tr('Photo impossible'), tr('Réessaie, ou choisis une photo existante.'));
    }
  };
  const toApp = async () => {
    if (!session) return router.push('/sign-in');
    try {
      router.push({ pathname: '/post-new', params: { photo: await capture(view) } });
    } catch {
      notice(tr('Partage impossible'), tr('L’image n’a pas pu être préparée. Réessaie.'));
    }
  };

  const volume = workoutVolume(w);
  const sets: Partial<Record<Zone, number>> = {};
  for (const e of w.exercises) {
    const z = getExercise(e.exerciseId)?.zone;
    if (z) sets[z] = (sets[z] ?? 0) + workSets(e).length;
  }
  const max = Math.max(1, ...Object.values(sets));
  // Sur la photo, une zone au repos reste visible quel que soit le fond.
  const color = (z: Zone) => (sets[z] ? heatColor(dark, sets[z] / max) : 'rgba(255,255,255,0.24)');
  const styles: { value: Style; label: string }[] = [
    ...(record ? [{ value: 'record' as const, label: tr('Record') }] : []),
    { value: 'seance', label: tr('Séance') }, { value: 'zones', label: tr('Zones') }, { value: 'rien', label: tr('Rien') },
  ];

  return (
    <Page>
      <View ref={view} collapsable={false} style={{ height: 480, borderRadius: 14, overflow: 'hidden', backgroundColor: '#04502F' }}>
        {photo ? (
          <Image source={{ uri: photo }} style={{ position: 'absolute', inset: 0 }} contentFit="cover" accessibilityLabel={tr('Ta photo')} />
        ) : (
          <LinearGradient colors={['#1FB573', '#04502F', '#06140E']} locations={[0, 0.62, 1]} style={{ position: 'absolute', inset: 0, padding: 40, paddingTop: 110 }}>
            {style === 'zones' ? null : <WeekBar onGloss done={3} target={3} />}
          </LinearGradient>
        )}
        <LinearGradient colors={['rgba(6,20,14,0)', 'rgba(6,20,14,0.88)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: style === 'rien' ? 90 : 290 }} />
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: 18, gap: 4 }}>
          {style === 'record' && record ? (
            <>
              <Txt v="strong" style={{ color: '#F2C230' }}>{tr('Record battu')}</Txt>
              <Txt v="hero" style={{ color: '#FFFFFF', fontSize: 52, lineHeight: 57 }}>
                {record.label === 'kg' ? kg(record.value) : record.label === 'seconds' ? clock(record.value) : plural(record.value, 'rép.', 'rép.')}
              </Txt>
              <Txt v="strong" style={{ color: '#FFFFFF' }}>{exerciseName(record.exerciseId)}</Txt>
            </>
          ) : null}
          {style === 'seance' ? <Txt v="hero" style={{ color: '#FFFFFF' }} numberOfLines={2}>{savedName(w.title)}</Txt> : null}
          {style === 'zones' ? (
            <Row style={{ justifyContent: 'center', gap: 24 }}>
              <Silhouette width={92} color={color} />
              <Silhouette back width={92} color={color} />
            </Row>
          ) : null}
          {style === 'rien' ? null : (
            <Txt v="label" style={{ color: '#CBEBDA', marginTop: 8 }}>
              {[dateLabel(w.startedAt), duration(w.endedAt - w.startedAt), volume ? tr('{0} soulevés', volumeLabel(volume)) : plural(doneSetCount(w), 'série')].join('   ')}
            </Txt>
          )}
          <Txt v="strong" style={{ color: '#CBEBDA' }}>Amigains</Txt>
        </View>
      </View>
      <Row style={{ flexWrap: 'wrap' }}>
        {styles.map((s) => <Chip key={s.value} label={s.label} on={s.value === style} onPress={() => setStyle(s.value)} />)}
      </Row>
      <Row>
        {Platform.OS === 'web' ? null : <Button kind="plain" icon="camera" label={tr('Prendre')} style={{ flex: 1 }} onPress={() => pick(true)} />}
        <Button kind="plain" icon="image" label={photo ? tr('Changer') : tr('Ma galerie')} style={{ flex: 1 }} onPress={() => pick(false)} />
      </Row>
      <Button label={tr('Partager dans Amigains')} onPress={toApp} />
      <ShareButtons view={view} />
      <Txt v="small" c="muted" style={{ textAlign: 'center' }}>{tr('L’image part sans le lieu ni les détails cachés de ta photo d’origine.')}</Txt>
    </Page>
  );
}
