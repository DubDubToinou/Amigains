import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, Switch, View } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { tr } from '@/i18n';
import { useAuth } from '@/lib/auth';
import { dayLabel, dayTime, kg, num, plural } from '@/lib/format';
import { photoUri } from '@/lib/photo-files';
import { capture } from '@/lib/share-image';
import { topExercises } from '@/lib/stats';
import type { Photo, Pose } from '@/lib/types';
import { bestOf } from '@/lib/workout';
import { useStore } from '@/store/store';
import { Figure, Info } from '@/ui/blocks';
import { notice } from '@/ui/dialogs';
import { FaceMask } from '@/ui/face-mask';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, Empty, Page, Row, Txt } from '@/ui/kit';
import { ShareButtons } from '@/ui/share-buttons';
import { useColors } from '@/ui/theme';

import { POSES } from './index';

export default function Compare() {
  const c = useColors();
  const { session } = useAuth();
  const photos = useStore((s) => s.photos);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const poses = POSES.filter((p) => photos.filter((x) => x.pose === p.value).length > 1);
  const [pose, setPose] = useState<Pose>(poses[0]?.value ?? 'face');
  const list = useMemo(() => photos.filter((p) => p.pose === pose).sort((a, b) => a.date.localeCompare(b.date)), [photos, pose]);
  const [picked, setPicked] = useState<{ a?: string; b?: string }>({});
  const [sharing, setSharing] = useState(false);
  const [hideFace, setHideFace] = useState(true);
  const [hideWeight, setHideWeight] = useState(true);
  const view = useRef<ComponentRef<typeof View>>(null);
  const a = list.find((p) => p.id === picked.a) ?? list[0];
  const b = list.find((p) => p.id === picked.b) ?? list.at(-1);
  if (!a || !b || a === b)
    return <Page><Empty title={tr('Il faut deux photos')} text={tr('Prends-en une par mois, dans la même pose, pour les comparer ici.')} action={<Button label={tr('Prendre une photo')} onPress={() => router.replace('/photos/new')} />} /></Page>;

  const [from, to] = [dayTime(a.date) - 43200000, dayTime(b.date) + 43200000];
  const between = workouts.filter((w) => w.startedAt >= from && w.startedAt < to);
  const main = topExercises(between).find((e) => bestOf(between, e.exerciseId).kg)?.exerciseId;
  const old = main ? bestOf(workouts.filter((w) => w.startedAt < from + 14 * 86400000), main).kg : 0;
  const gain = main && old ? bestOf(between, main).kg - old : 0;
  const weightAt = (day: string) => weights.filter((w) => w.date <= day).at(-1)?.kg;
  const [wa, wb] = [weightAt(a.date), weightAt(b.date)];
  const change = wa && wb ? Math.round((wb - wa) * 10) / 10 : null;

  const toApp = async () => {
    if (!session) return router.push('/sign-in');
    try {
      router.push({ pathname: '/post-new', params: { photo: await capture(view) } });
    } catch {
      notice(tr('Partage impossible'), tr('L’image n’a pas pu être préparée. Réessaie.'));
    }
  };

  return (
    <Page>
      <Txt v="title">{tr('Ton évolution')}</Txt>
      <Txt c="muted">{tr('Du {0} au {1}', dayLabel(a.date), dayLabel(b.date))}</Txt>
      {poses.length > 1 ? (
        <Row style={{ flexWrap: 'wrap' }}>
          {poses.map((p) => <Chip key={p.value} label={p.label} on={p.value === pose} onPress={() => { setPose(p.value); setPicked({}); }} />)}
        </Row>
      ) : null}

      {sharing ? (
        <View ref={view} collapsable={false} style={{ backgroundColor: '#04502F', borderRadius: 14, overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row' }}>
            {[a, b].map((p) => (
              <View key={p.id} style={{ flex: 1, height: 300, overflow: 'hidden' }}>
                <Image source={{ uri: photoUri(p.file) }} style={{ flex: 1 }} contentFit="cover" accessibilityLabel={tr('Photo du {0}', dayLabel(p.date))} />
                {hideFace ? <FaceMask x={46} y={14} /> : null}
                <Txt v="label" style={{ position: 'absolute', left: 8, bottom: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, overflow: 'hidden', backgroundColor: '#06140E', color: '#EDF7F1' }}>
                  {dayLabel(p.date)}
                </Txt>
              </View>
            ))}
          </View>
          <Row style={{ padding: 14, justifyContent: 'space-between' }}>
            <Txt v="strong" c="onGloss">{plural(between.length, tr('séance'))}{!hideWeight && change !== null ? `, ${change > 0 ? '+' : ''}${kg(change)}` : ''}</Txt>
            <Txt v="strong" c="onGlossMuted">Amigains</Txt>
          </Row>
        </View>
      ) : <Slider key={a.id + b.id} a={a} b={b} />}

      {list.length > 2 && !sharing ? (
        <Card>
          {(['a', 'b'] as const).map((side) => (
            <View key={side} style={{ gap: 8 }}>
              <Txt v="strong">{side === 'a' ? tr('Avant') : tr('Après')}</Txt>
              <Row style={{ flexWrap: 'wrap' }}>
                {list.filter((p) => (side === 'a' ? p !== b : p !== a)).map((p) => (
                  <Chip key={p.id} label={dayLabel(p.date)} on={p === (side === 'a' ? a : b)} onPress={() => setPicked({ a: a.id, b: b.id, [side]: p.id })} />
                ))}
              </Row>
            </View>
          ))}
        </Card>
      ) : null}

      {sharing ? (
        <>
          <Card>
            <Txt v="heading">{tr('Avant de partager')}</Txt>
            <Row>
              <Txt style={{ flex: 1 }}>{tr('Cacher mon visage')}</Txt>
              <Switch accessibilityLabel={tr('Cacher mon visage')} value={hideFace} onValueChange={setHideFace} trackColor={{ true: c.accent }} />
            </Row>
            {hideFace ? <Txt v="small" c="muted">{tr('Fais glisser chaque rond sur ton visage, puis vérifie l’image ci-dessus : c’est exactement elle qui partira.')}</Txt> : null}
            {change !== null ? (
              <Row>
                <Txt style={{ flex: 1 }}>{tr('Cacher mon poids')}</Txt>
                <Switch accessibilityLabel={tr('Cacher mon poids')} value={hideWeight} onValueChange={setHideWeight} trackColor={{ true: c.accent }} />
              </Row>
            ) : null}
          </Card>
          <Button label={tr('Partager dans Amigains')} onPress={toApp} />
          <ShareButtons view={view} />
          <Button kind="plain" label={tr('Garder pour moi')} onPress={() => setSharing(false)} />
        </>
      ) : (
        <>
          <Card>
            <Row style={{ alignItems: 'flex-start' }}>
              <Figure value={num(between.length)} label={between.length > 1 ? tr('séances') : tr('séance')} />
              {gain > 0 && main ? <Figure value={`+${kg(gain)}`} label={exerciseName(main).toLowerCase()} /> : null}
            </Row>
          </Card>
          <Button kind="plain" icon="share" label={tr('Partager')} onPress={() => setSharing(true)} />
          <Info icon="lock" color="gold" title={tr('Rien n’est encore parti')} text={tr('Partager ouvre d’abord un aperçu, avec ton visage et ton poids cachés.')} />
        </>
      )}
    </Page>
  );
}

/** L'image « après » se dévoile sous le doigt. */
function Slider({ a, b }: { a: Photo; b: Photo }) {
  const [width, setWidth] = useState(0);
  const [x, setX] = useState<number | null>(null);
  const at = x ?? width / 2;
  const [pan] = useState(() => {
    let origin = 0;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      // Un geste vertical reste un défilement de la page.
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: (e) => {
        origin = e.nativeEvent.locationX;
        setX(origin);
      },
      onPanResponderMove: (_e, g) => setX(origin + g.dx),
    });
  });
  const cut = Math.min(width, Math.max(0, at));
  const nudge = (d: number) => setX(Math.min(width, Math.max(0, cut + d * width)));
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)} {...pan.panHandlers}
      accessible accessibilityRole="adjustable" accessibilityLabel={tr('Comparer le {0} et le {1}', dayLabel(a.date), dayLabel(b.date))}
      accessibilityValue={{ min: 0, max: 100, now: width ? Math.round((cut / width) * 100) : 50 }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)}
      style={{ height: 420, borderRadius: 14, overflow: 'hidden', backgroundColor: '#0C2118' }}>
      {/* `pointerEvents` : le doigt doit toujours être mesuré par rapport au cadre entier. */}
      <View pointerEvents="none" style={{ flex: 1 }}>
        <Image source={{ uri: photoUri(b.file) }} style={{ position: 'absolute', width, height: 420 }} contentFit="cover" />
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: cut, overflow: 'hidden' }}>
          <Image source={{ uri: photoUri(a.file) }} style={{ width, height: 420 }} contentFit="cover" />
        </View>
        <View style={{ position: 'absolute', left: cut - 2, top: 0, bottom: 0, width: 4, backgroundColor: '#FFFFFF' }} />
        <View style={{ position: 'absolute', left: cut - 22, top: 188, width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="swap" size={24} color="#06140E" />
        </View>
      </View>
    </View>
  );
}
