import { useColorScheme } from 'react-native';

import { useStore } from '@/store/store';

/**
 * Charte « Émeraude » : verts profonds et brillants, or pour les récompenses.
 * Les contrastes texte/fond sont vérifiés dans src/__tests__/theme.test.ts.
 */
export const light = {
  bg: '#E6F0EA', surface: '#FFFFFF', sunken: '#EFF6F2', line: '#C5D8CD',
  text: '#0A1F15', muted: '#4C6458',
  /** Vert d'action : icônes, liens, jauges, graphiques. */
  accent: '#067344', onAccent: '#FFFFFF',
  /** Dégradé brillant des boutons et des grandes surfaces, du haut vers le bas. */
  glossTop: '#087546', glossBottom: '#04502F', onGloss: '#FFFFFF', onGlossMuted: '#CBEBDA', glossLine: '#3FB583',
  doneSoft: '#D3EFE0', gold: '#8A6100', goldFill: '#F2C230', onGold: '#0A1F15',
  streak: '#C2500A', xp: '#0B6B78', danger: '#B3261E',
  bar: '#7F9689',
  /** Intensité, de « jamais travaillé » à « le plus travaillé ». */
  heat0: '#E3ECE7', heat1: '#B5E0C9', heat2: '#6CC79B', heat3: '#1E9A63', heat4: '#04502F',
};
export type Colors = typeof light;
export const dark: Colors = {
  bg: '#06140E', surface: '#0C2118', sunken: '#143326', line: '#23493A',
  text: '#EDF7F1', muted: '#9CBBAA',
  accent: '#2BD98A', onAccent: '#06140E',
  glossTop: '#087546', glossBottom: '#04502F', onGloss: '#FFFFFF', onGlossMuted: '#CBEBDA', glossLine: '#3FB583',
  doneSoft: '#0F4A31', gold: '#F2C230', goldFill: '#F2C230', onGold: '#0A1F15',
  streak: '#FF9A4D', xp: '#6FDCE3', danger: '#FF7A6E',
  bar: '#5E7D6E',
  heat0: '#173528', heat1: '#17583D', heat2: '#168457', heat3: '#1FB573', heat4: '#6DF5B4',
};

/** Thème choisi dans le profil, ou celui du téléphone. */
export function useDark(): boolean {
  const phone = useColorScheme();
  const choice = useStore((s) => s.settings.theme);
  return (choice === 'auto' ? phone : choice) === 'dark';
}
export const useColors = (): Colors => (useDark() ? dark : light);

export const heatColor = (c: Colors, ratio: number) =>
  ratio <= 0 ? c.heat0 : ratio <= 0.25 ? c.heat1 : ratio <= 0.5 ? c.heat2 : ratio <= 0.75 ? c.heat3 : c.heat4;

/**
 * Gabarito partout. Chaque graisse est une police à part : ne pas utiliser `fontWeight`,
 * Android afficherait un faux gras ou la police du système.
 */
export const FONT = {
  regular: 'Gabarito_400Regular',
  strong: 'Gabarito_600SemiBold',
  heading: 'Gabarito_700Bold',
  display: 'Gabarito_800ExtraBold',
} as const;
export const MAX_WIDTH = 640;
