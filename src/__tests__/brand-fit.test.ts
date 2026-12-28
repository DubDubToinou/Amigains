import { nameFits } from '@/lib/brand-fit';

const phone = { width: 390, centered: true };

test('le nom entier s’affiche à côté d’un titre court', () => {
  expect(nameFits({ ...phone, title: 'Séance' })).toBe(true);
  expect(nameFits({ ...phone, title: 'Exercice', action: 40, centered: false })).toBe(true);
});

test('le logo reste seul quand le nom gênerait le titre', () => {
  expect(nameFits({ ...phone, title: 'Ajouter des exercices' })).toBe(false);
  expect(nameFits({ ...phone, title: 'Exercice', action: 40 })).toBe(false);
  expect(nameFits({ ...phone, title: 'Récompenses', width: 320 })).toBe(false);
});

test('une grande taille de texte laisse moins de place', () => {
  expect(nameFits({ ...phone, centered: false, title: 'Mes habitudes' })).toBe(true);
  expect(nameFits({ ...phone, centered: false, title: 'Mes habitudes', fontScale: 1.6 })).toBe(false);
});

test('une tablette a la place pour tous les titres', () => {
  expect(nameFits({ width: 820, centered: true, title: 'Ajouter des exercices' })).toBe(true);
});
