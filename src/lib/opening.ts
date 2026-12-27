export type Opening = 'unfold' | 'sweep';
/** Étapes d'un mouvement : [milliseconde, valeur]. */
export type Track = [ms: number, value: number][];

/** Durée de chaque ouverture, avec un court arrêt sur le logo. */
export const END: Record<Opening, number> = { unfold: 2000, sweep: 2250 };

const STEPS = 12;
const ease = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/**
 * Points d'interpolation adoucis entre deux étapes. Le moteur d'animation natif ignore
 * les courbes posées sur une interpolation : on les découpe donc en petits segments.
 */
export function glide(track: Track) {
  const inputRange = [track[0][0]];
  const outputRange = [track[0][1]];
  for (let i = 1; i < track.length; i++) {
    const [a, from] = track[i - 1];
    const [b, to] = track[i];
    const steps = from === to ? 1 : STEPS;
    for (let s = 1; s <= steps; s++) {
      inputRange.push(a + ((b - a) * s) / steps);
      outputRange.push(s === steps ? to : from + (to - from) * ease(s / steps));
    }
  }
  return { inputRange, outputRange };
}

/** Milliseconde où un mouvement qui décroît atteint une valeur. */
export function moment(track: Track, value: number) {
  const { inputRange, outputRange } = glide(track);
  const i = outputRange.findIndex((v) => v <= value);
  if (i < 0) return inputRange[inputRange.length - 1];
  if (i === 0) return inputRange[0];
  const part = (outputRange[i - 1] - value) / (outputRange[i - 1] - outputRange[i]);
  return inputRange[i - 1] + part * (inputRange[i] - inputRange[i - 1]);
}
