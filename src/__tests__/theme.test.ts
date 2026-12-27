import { dark, light, type Colors } from '@/ui/theme';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const TEXT: [keyof Colors, keyof Colors][] = [
  ['text', 'bg'], ['text', 'surface'], ['text', 'sunken'], ['text', 'doneSoft'],
  ['muted', 'bg'], ['muted', 'surface'], ['muted', 'sunken'],
  ['accent', 'surface'], ['accent', 'bg'], ['danger', 'surface'], ['danger', 'bg'], ['gold', 'surface'],
  ['streak', 'surface'], ['xp', 'surface'],
  ['onAccent', 'accent'], ['onGloss', 'glossTop'], ['onGlossMuted', 'glossTop'], ['onGlossMuted', 'glossBottom'], ['onGloss', 'glossBottom'], ['onGold', 'goldFill'],
];

test.each([['clair', light], ['sombre', dark]])('contrastes du thème %s', (_name, c) => {
  const weak = TEXT.map(([a, b]) => ({ pair: `${a}/${b}`, value: contrast(c[a], c[b]) })).filter((x) => x.value < 4.5);
  expect(weak).toEqual([]);
});
