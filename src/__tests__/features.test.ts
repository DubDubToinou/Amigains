import { FEATURES, isOpen } from '@/lib/features';
import type { Photo, Season } from '@/lib/types';

const none = { seasons: [], photos: [] };
const season: Season = { id: 's', exerciseId: '25', start: 0, startKg: 60, endedAt: 1 };
const photo: Photo = { id: 'p', date: '2026-12-01', pose: 'face', file: 'p.jpg' };

test('les fonctions mises de côté sont fermées', () => {
  expect(Object.entries(FEATURES).filter(([, on]) => on)).toEqual([['analyses', true]]);
  expect(isOpen('meals', none)).toBe(false);
  expect(isOpen('slim', none)).toBe(false);
});

test('une saison commencée et des photos déjà prises restent accessibles', () => {
  expect(isOpen('seasons', { ...none, seasons: [season] })).toBe(true);
  expect(isOpen('photos', { ...none, photos: [photo] })).toBe(true);
  expect(isOpen('seasons', { ...none, photos: [photo] })).toBe(false);
});

test('un réglage à `true` rend la fonction', () => {
  expect(isOpen('meals', none, { ...FEATURES, meals: true })).toBe(true);
});
