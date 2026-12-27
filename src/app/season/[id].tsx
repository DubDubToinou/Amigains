import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, View } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { tr } from '@/i18n';
import { duration, kg, plural, volumeLabel } from '@/lib/format';
import { seasonRecap } from '@/lib/season';
import { useStore } from '@/store/store';
import { Icon, type IconName } from '@/ui/icons';
import { Button, Empty, Page, Row, Txt } from '@/ui/kit';
import { ShareButtons } from '@/ui/share-buttons';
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
    { icon: 'film', small: tr('Saison {0}', seasons.indexOf(s) + 1), big: exerciseName(s.exerciseId), text: tr('12 semaines, une seule idée en tête.') },
    { icon: 'calendar', small: tr('Tu es venu'), big: plural(r.sessions, 'fois', 'fois'), text: r.minutes ? tr('Soit {0} d’entraînement.', duration(r.minutes * 60000)) : tr('Chaque séance compte.') },
    { icon: 'exercises', small: tr('Tu as soulevé'), big: volumeLabel(r.volume), text: r.bestWeek ? tr('Ta plus grosse semaine : la {0}, avec {1}.', r.bestWeek.week === 1 ? tr('1re') : tr('{0}e', r.bestWeek.week), volumeLabel(r.bestWeek.volume)) : tr('Et ce n’est qu’un début.') },
    { icon: 'flame', small: tr('Rythme tenu'), big: tr('{0} semaines sur 12', r.weeks.filter(Boolean).length), text: tr('C’est la régularité qui fait tout le reste.') },
    { icon: 'trophy', small: tr('Records battus'), big: String(r.records), text: r.records ? tr('Tu t’es dépassé, noir sur blanc.') : tr('Ils attendent la prochaine saison.') },
    {
      icon: 'flag', small: tr('Charge maximale estimée'), big: kg(Math.round(r.toKg * 2) / 2),
      text: r.toKg > r.fromKg + 0.5 ? tr('Tu étais à {0}. Tu as gagné {1}.', kg(r.fromKg), kg(Math.round((r.toKg - r.fromKg) * 2) / 2)) : tr('Tu étais à {0}. Tenir sa force, c’est déjà progresser.', kg(r.fromKg)),
    },
  ];
  const last = slides.length - 1;

  useEffect(() => {
    if (!playing || at >= last) return;
    const t = setTimeout(() => setAt((n) => Math.min(last, n + 1)), SLIDE_MS);
    return () => clearTimeout(t);
  }, [at, last, playing]);

  if (!s || !r) return <Page><Empty title={tr('Saison introuvable')} text={tr('Elle a peut-être été effacée.')} /></Page>;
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
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Écran précédent')} onPress={() => go(-1)} style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '35%' }} />
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Écran suivant')} onPress={() => go(1)} style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: '65%' }} />
      </View>
      <ShareButtons main view={view} onShare={() => setPlaying(false)} />
      {at === last ? <Button kind="plain" label={tr('Revoir le film')} icon="play" onPress={() => { setAt(0); setPlaying(true); }} /> : null}
    </Page>
  );
}
