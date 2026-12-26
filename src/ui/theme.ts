import { useColorScheme } from 'react-native';

/** Palette tirée des disques olympiques : rouge 25, bleu 20, jaune 15, vert 10. */
const light = {
  bg: '#E9ECEF', surface: '#FFFFFF', sunken: '#F1F3F5', line: '#D3D8DD',
  text: '#14171B', muted: '#565F69',
  primary: '#C8202F', onPrimary: '#FFFFFF', primarySoft: '#FBE9EB',
  blue: '#1F5FBF', yellow: '#F2B705', green: '#23784A', greenSoft: '#DFF1E6',
  bar: '#8B949E',
};
export type Colors = typeof light;
const dark: Colors = {
  bg: '#0F1215', surface: '#1A1F24', sunken: '#242A30', line: '#323A42',
  text: '#F1F3F5', muted: '#A0AAB4',
  primary: '#D92F41', onPrimary: '#FFFFFF', primarySoft: '#3A1D22',
  blue: '#5B93E6', yellow: '#F2B705', green: '#4FBF7D', greenSoft: '#173324',
  bar: '#6B7580',
};

export const useColors = (): Colors => (useColorScheme() === 'dark' ? dark : light);

export const DISPLAY = 'BarlowCondensed_700Bold';
export const DISPLAY_MEDIUM = 'BarlowCondensed_600SemiBold';
export const MAX_WIDTH = 640;
