import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, View } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { duration, kg, plural, volumeLabel } from '@/lib/format';
import { seasonRecap } from '@/lib/season';
import { shareView } from '@/lib/share-image';
import { useStore } from '@/store/store';
import { Icon, type IconName } from '@/ui/icons';
import { Button, Empty, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const SLIDE_MS = 4000;

/** Le film : quelques écrans qui s'enchaînent seuls. Toucher à droite avance, à gauche recule. */
export default function SeasonFilm() {
  const c = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const seasons = useStore((s) => s.seasons);
  const workouts = useStore((s) => s.workouts);
  const settings = useStore((s) => s.settings);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const view = useRef<ComponentRef<typeof View>>(null);
  const s = seasons.find((x) => x.id === id);
  const r = s && seasonRecap(s, workouts, settings);

  const slides: { icon: IconName; small: string; big: string; text: string }[] = !s || !r ? [] : [
    { icon: 'film', small: `Saison ${seasons.indexOf(s) + 1}`, big: exerciseName(s.exerciseId), text: '12 semaines, une seule idée en tête.' },
    { icon: 'calendar', small: 'Tu es venu', big: plural(r.sessions, 'fois', 'fois'), text: r.minutes ? `Soit ${duration(r.minutes * 60000)} d’entraînement.` : 'Chaque séance compte.' },
    { icon: 'exercises', small: 'Tu as soulevé', big: volumeLabel(r.volume), text: r.bestWeek ? `Ta plus grosse semaine : la ${r.bestWeek.week === 1 ? '1re' : `${r.bestWeek.week}e`}, avec ${volumeLabel(r.bestWeek.volume)}.` : 'Et ce n’est qu’un début.' },
    { icon: 'flame', small: 'Rythme tenu', big: `${r.weeks.filter(Boolean).length} semaines sur 12`, text: 'C’est la régularité qui fait tout le reste.' },
    { icon: 'trophy', small: 'Records battus', big: String(r.records), text: r.records ? 'Tu t’es dépassé, noir sur blanc.' : 'Ils attendent la prochaine saison.' },
    {
      icon: 'flag', small: 'Charge maximale estimée', big: kg(Math.round(r.toKg * 2) / 2),
      text: r.toKg > r.fromKg + 0.5 ? `Tu étais à ${kg(r.fromKg)}. Tu as gagné ${kg(Math.round((r.toKg - r.fromKg) * 2) / 2)}.` : `Tu étais à ${kg(r.fromKg)}. Tenir sa force, c’est déjà progresser.`,
    },
  ];
  const last = slides.length - 1;

  useEffect(() => {
    if (!playing || at >= last) return;
    const t = setTimeout(() => setAt((n) => Math.min(last, n + 1)), SLIDE_MS);
    return () => clearTimeout(t);
  }, [at, last, playing]);

  if (!s || !r) return <Page><Empty title="Saison introuvable" text="Elle a peut-être été effacée." /></Page>;
  const slide = slides[at];
  const go = (delta: number) => {
    setPlaying(false);
    setAt((n) => Math.min(last, Math.max(0, n + delta)));
  };

  return (
    <Page>
      <View ref={view} collapsable={false} style={{ borderRadius: 18, overflow: 'hidden', backgroundColor: c.glossBottom }}>
        <LinearGradient colors={[c.glossTop, c.glossBottom, '#04391F']} style={{ height: 460, padding: 24, justifyContent: 'space-between' }}>
          <Row style={{ gap: 5 }}>
            {slides.map((x, i) => (
              <View key={x.small} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= at ? c.goldFill : c.glossLine }} />
            ))}
          </Row>
          <View accessibilityLiveRegion="polite" style={{ gap: 10 }}>
            <Icon name={slide.icon} size={54} color={c.goldFill} />
            <Txt v="heading" c="onGlossMuted">{slide.small}</Txt>
            <Txt v="hero" c="onGloss" adjustsFontSizeToFit numberOfLines={3}>{slide.big}</Txt>
            <Txt v="heading" c="onGloss">{slide.text}</Txt>
          </View>
          <Txt v="strong" c="onGlossMuted">Amigains</Txt>
        </LinearGradient>
        <Pressable accessibilityRole="button" accessibilityLabel="Écran précédent" onPress={() => go(-1)} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '35%' }} />
        <Pressable accessibilityRole="button" accessibilityLabel="Écran suivant" onPress={() => go(1)} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '65%' }} />
      </View>
      <Button label="Partager cette image" icon="share" onPress={() => { setPlaying(false); void shareView(view); }} />
      {at === last ? <Button kind="plain" label="Revoir le film" icon="play" onPress={() => { setAt(0); setPlaying(true); }} /> : null}
    </Page>
  );
}
