import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';

import type { Exercise } from '@/data/catalog';
import { muscleImage, posesOf } from '@/data/visuals';
import { tr } from '@/i18n';

import { Icon } from './icons';
import { IconButton, Txt } from './kit';

/** Fond commun à tous les dessins, le même en clair et en sombre. */
const BACK = '#E6FBF2';
const INK = '#067344';

/** Vignette : le mouvement s'il est dessiné, sinon le muscle travaillé. */
export function ExerciseThumb({ exercise: e, size = 56 }: { exercise: Exercise | undefined; size?: number }) {
  const pose = e && posesOf(e.id)?.at(-1);
  const source = pose ?? (e && muscleImage(e.muscle));
  return (
    <View
      accessible={false}
      style={{
        width: size, height: size, borderRadius: 12, overflow: 'hidden', backgroundColor: BACK,
        alignItems: 'center', justifyContent: 'center',
      }}>
      {source ? (
        <Image source={source} contentFit="contain" style={{ width: pose ? size : size - 10, height: pose ? size : size - 10 }} />
      ) : (
        <Icon name="walk" size={size / 2.2} color={INK} />
      )}
    </View>
  );
}

/** Grand visuel de la fiche : passe du départ à la fin du mouvement, comme une animation à deux images. */
export function ExerciseVisual({ exercise: e }: { exercise: Exercise }) {
  const poses = posesOf(e.id);
  const muscle = muscleImage(e.muscle);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const moves = (poses?.length ?? 0) > 1;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (reduced) setPlaying(false);
    });
  }, []);
  useEffect(() => {
    if (!moves || !playing) return;
    const timer = setInterval(() => setStep((s) => 1 - s), 1100);
    return () => clearInterval(timer);
  }, [moves, playing]);

  if (!poses && !muscle) return null;
  return (
    <View style={{ borderRadius: 18, overflow: 'hidden', backgroundColor: BACK, alignItems: 'center' }}>
      {poses ? (
        <View accessible accessibilityRole="image" accessibilityLabel={tr('Démonstration : {0}', e.name)} style={{ width: '100%', maxWidth: 340, aspectRatio: 1 }}>
          {/* Les deux images restent montées, pour que le passage de l'une à l'autre soit immédiat. */}
          {poses.map((source, i) => (
            <Image
              key={i} source={source} contentFit="contain"
              style={{ position: 'absolute', width: '100%', height: '100%', opacity: i === step ? 1 : 0 }}
            />
          ))}
        </View>
      ) : (
        <View accessible accessibilityRole="image" accessibilityLabel={tr('Muscle travaillé : {0}', tr(e.muscle))} style={{ alignItems: 'center', paddingVertical: 18, gap: 6 }}>
          <Image source={muscle} contentFit="contain" style={{ width: 150, height: 150 }} />
          <Txt v="small" style={{ color: '#23493A' }}>{tr('Muscle travaillé : {0}', tr(e.muscle))}</Txt>
        </View>
      )}
      {poses && muscle ? (
        <Image
          source={muscle} contentFit="contain" accessibilityLabel={tr('Muscle travaillé : {0}', tr(e.muscle))}
          style={{ position: 'absolute', left: 12, bottom: 12, width: 58, height: 58 }}
        />
      ) : null}
      {moves ? (
        <View style={{ position: 'absolute', right: 6, top: 6 }}>
          <IconButton
            icon={playing ? 'pause' : 'play'} color={INK}
            label={playing ? tr('Mettre l’animation en pause') : tr('Lancer l’animation')} onPress={() => setPlaying((p) => !p)}
          />
        </View>
      ) : null}
    </View>
  );
}
