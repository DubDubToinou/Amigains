import { useColorScheme } from 'react-native';

/**
 * Charte « Fonte » : fonds neutres, un seul vert vif pour agir, un vert profond en aplat pour la surface mise en avant.
 * L'or ne sert qu'aux récompenses. Les contrastes texte/fond sont vérifiés dans src/__tests__/theme.test.ts.
 */
export const light = {
  bg: '#FFFFFF', surface: '#FFFFFF', sunken: '#F0F2EF', line: '#DADFDA',
  text: '#121513', muted: '#5C655F',
  /** Vert d'action : boutons, sélection, jauges, graphiques. */
  accent: '#067344', onAccent: '#FFFFFF',
  /** Aplat de la surface mise en avant, une par écran au plus. `glossLine` y trace les filets. */
  gloss: '#0A3F29', onGloss: '#FFFFFF', onGlossMuted: '#A9C9B8', glossLine: '#2F6B4F', onGlossAccent: '#2BD98A',
  doneSoft: '#E4F3EA', gold: '#7E5B0A', goldFill: '#D9B044', onGold: '#121513',
  streak: '#A8480F', xp: '#3F5F66', danger: '#B3261E',
  bar: '#8D968F',
  /** Intensité, de « jamais travaillé » à « le plus travaillé ». */
  heat0: '#E2E6E2', heat1: '#B9DCC8', heat2: '#74C29C', heat3: '#1E9A63', heat4: '#04502F',
};
export type Colors = typeof light;
export const dark: Colors = {
  bg: '#101311', surface: '#101311', sunken: '#1B1F1C', line: '#2B312D',
  text: '#F0F2EF', muted: '#98A19B',
  accent: '#2BD98A', onAccent: '#0B120E',
  gloss: '#0A3F29', onGloss: '#FFFFFF', onGlossMuted: '#A9C9B8', glossLine: '#2F6B4F', onGlossAccent: '#2BD98A',
  doneSoft: '#15291F', gold: '#D9B044', goldFill: '#D9B044', onGold: '#121513',
  streak: '#E8965A', xp: '#9CB8BD', danger: '#F0857B',
  bar: '#6C756F',
  heat0: '#2A302C', heat1: '#1C4D36', heat2: '#1B7A52', heat3: '#22AD70', heat4: '#4BE3A0',
};

export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

export const heatColor = (c: Colors, ratio: number) =>
  ratio <= 0 ? c.heat0 : ratio <= 0.25 ? c.heat1 : ratio <= 0.5 ? c.heat2 : ratio <= 0.75 ? c.heat3 : c.heat4;

/**
 * Barlow pour lire, Barlow Condensed pour les titres et les chiffres. Chaque graisse est une police à part :
 * ne pas utiliser `fontWeight`, Android afficherait un faux gras ou la police du système.
 */
export const FONT = {
  regular: 'Barlow_500Medium',
  strong: 'Barlow_600SemiBold',
  heading: 'Barlow_700Bold',
  display: 'BarlowCondensed_600SemiBold',
} as const;
export const MAX_WIDTH = 640;
