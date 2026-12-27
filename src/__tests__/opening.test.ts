import { glide, moment, type Track } from '@/lib/opening';

const track: Track = [[100, 0], [500, 40], [900, 40], [1300, -10]];

test('un mouvement passe par ses étapes, dans l’ordre du temps', () => {
  const { inputRange, outputRange } = glide(track);
  for (const [ms, value] of track) expect(outputRange[inputRange.indexOf(ms)]).toBe(value);
  expect(inputRange.every((ms, i) => i === 0 || ms > inputRange[i - 1])).toBe(true);
  expect(outputRange).toHaveLength(inputRange.length);
});

test('moment où la barre atteint une lettre', () => {
  const bar: Track = [[1000, 300], [1500, 0]];
  expect(moment(bar, 150)).toBeCloseTo(1250);
  expect(moment(bar, 400)).toBe(1000);
  expect(moment(bar, -5)).toBe(1500);
});
