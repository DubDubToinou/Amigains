import { storeUrl } from 'expo-store-review';
import { Platform } from 'react-native';

import { reviewDue, reviewUrl } from '@/lib/review';
import { countOpen, eraseAll, getState, loadStore, setReviewAsked, updateSettings } from '@/store/store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-store-review', () => ({ storeUrl: jest.fn() }));

const DAY = 86_400_000;
const due = (days = 0) => reviewDue(getState(), Date.now() + days * DAY);

beforeAll(loadStore);
beforeEach(async () => {
  await eraseAll();
  updateSettings({ onboarded: true });
});

test('demande à la deuxième ouverture, puis un mois plus tard', () => {
  countOpen();
  expect(due()).toBe(false);
  countOpen();
  expect(due()).toBe(true);
  setReviewAsked(Date.now());
  expect(due(29)).toBe(false);
  expect(due(31)).toBe(true);
});

test('plus aucune demande une fois le réglage coupé', () => {
  countOpen();
  countOpen();
  updateSettings({ reviewPrompt: false });
  expect(due(365)).toBe(false);
});

test('page de notation : absente sans adresse, directe sur l’App Store', () => {
  jest.replaceProperty(Platform, 'OS', 'ios');
  jest.mocked(storeUrl).mockReturnValueOnce(null).mockReturnValueOnce('https://apps.apple.com/app/id1');
  expect(reviewUrl()).toBeNull();
  expect(reviewUrl()).toBe('https://apps.apple.com/app/id1?action=write-review');
});
