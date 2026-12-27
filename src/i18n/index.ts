import { getLocales } from 'expo-localization';
import { useSyncExternalStore } from 'react';

import { EN, EN_PLURALS } from './en';

/**
 * Les textes sont écrits en français dans le code, et chaque langue les traduit à partir de cette phrase.
 * Un texte sans traduction s'affiche en français ; `src/__tests__/i18n.test.ts` vérifie qu'il n'en manque aucun.
 *
 * Ajouter une langue : un fichier comme `en.ts`, une ligne dans `LANGUAGES` et une dans `DICTIONARIES`, puis les
 * textes du téléphone (`locales` dans app.json) et les explications d'exercices (scripts/catalogue).
 */
export const LANGUAGES = { fr: 'Français', en: 'English' } as const;
export type Language = keyof typeof LANGUAGES;
/** `auto` suit la langue du téléphone. */
export type LanguageChoice = Language | 'auto';

/** Formes au singulier et au pluriel, rangées sous le singulier français. */
export type Plurals = Record<string, readonly [one: string, many: string]>;
const DICTIONARIES: Record<Exclude<Language, 'fr'>, { texts: Record<string, string>; plurals: Plurals }> = {
  en: { texts: EN, plurals: EN_PLURALS },
};

let choice: LanguageChoice = 'fr';
let current: Language = 'fr';
const listeners = new Set<() => void>();

/** Première langue du téléphone que l'application connaît. L'anglais sert à toutes les autres. */
export const pickLanguage = (codes: (string | null)[]): Language =>
  codes.find((c): c is Language => c !== null && c in LANGUAGES) ?? 'en';

export const phoneLanguage = () => pickLanguage(getLocales().map((l) => l.languageCode));

function apply(next: Language) {
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
}

export function setLanguage(next: LanguageChoice) {
  if (next === choice) return;
  choice = next;
  apply(next === 'auto' ? phoneLanguage() : next);
}

/** Android peut changer de langue pendant que l'application est ouverte. */
export const refreshLanguage = () => {
  if (choice === 'auto') apply(phoneLanguage());
};

export const getLanguage = () => current;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useLanguage = () => useSyncExternalStore(subscribe, getLanguage, getLanguage);

type Part = string | number | null | undefined | false;

/** Traduit un texte écrit en français. `{0}`, `{1}` sont remplacés par les valeurs suivantes. */
export function tr(text: string, ...parts: Part[]): string {
  const found = current === 'fr' ? text : (DICTIONARIES[current].texts[text] ?? text);
  return parts.length ? found.replace(/\{(\d)\}/g, (_, i) => String(parts[Number(i)] || (parts[Number(i)] === 0 ? 0 : ''))) : found;
}

/** Le mot accordé avec `n`, selon la règle de la langue : « 0 séance » mais « 0 workouts ». */
export function agree(n: number, one: string, many: string): string {
  if (current === 'fr') return n >= 2 ? many : one;
  const forms = DICTIONARIES[current].plurals[one] ?? [one, many];
  return n === 1 ? forms[0] : forms[1];
}

/** Le texte français et toutes ses traductions, pour chercher dans n'importe quelle langue. */
export const inEveryLanguage = (text: string) => [text, ...Object.values(DICTIONARIES).map((d) => d.texts[text] ?? text)];

/**
 * Rend traduisibles les textes d'une constante, lue avant que la langue soit connue : ils sont traduits à la lecture.
 * `keys` limite aux propriétés nommées ainsi ; sans `keys`, tous les textes sont concernés.
 */
export function localized<T extends object>(data: T, keys?: string[]): T {
  for (const [key, { value }] of Object.entries(Object.getOwnPropertyDescriptors(data))) {
    if (typeof value === 'string') {
      if (!keys || keys.includes(key)) Object.defineProperty(data, key, { enumerable: true, get: () => tr(value) });
    } else if (value && typeof value === 'object') localized(value, keys);
  }
  return data;
}

/**
 * Nom enregistré (séance, programme, aliment). Ceux de l'application sont gardés en français et traduits à l'affichage,
 * pour suivre un changement de langue ; ceux écrits par la personne restent tels quels.
 */
export function savedName(name: string): string {
  const season = name.match(/^Saison, semaine (\d+)$/);
  return season ? tr('Saison, semaine {0}', season[1]) : tr(name);
}

/** Calcule un texte destiné à être enregistré ou publié : toujours en français, traduit chez qui le lit. */
export function inFrench<T>(make: () => T): T {
  const before = current;
  current = 'fr';
  try {
    return make();
  } finally {
    current = before;
  }
}
