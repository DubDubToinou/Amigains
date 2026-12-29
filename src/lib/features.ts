import type { Photo, Season } from './types';

/**
 * Fonctions mises de côté pour la première version. Rien n'est supprimé : passer une ligne à `true` rend la fonction, ses écrans et
 * ses données. Les écrans masqués sont aussi fermés dans `src/app/_layout.tsx`.
 */
export const FEATURES = {
  /** Cordée, séance à deux, duels et relais. */
  together: false,
  /** Défis de groupe, dans la communauté. */
  challenges: false,
  /** Repas, protéines et code-barres. */
  meals: false,
  /** Saison de 12 semaines et son film. */
  seasons: false,
  /** Photo du mois, avant et après. */
  photos: false,
  /** « Ce qui te réussit », réservé à Premium. */
  analyses: true,
  /** Finesse en douceur. */
  slim: false,
  /** Mise de jetons sur soi. */
  bets: false,
} satisfies Record<string, boolean>;
export type Feature = keyof typeof FEATURES;

/** Une saison commencée se termine, et des photos déjà prises restent consultables : elles n'existent que sur ce téléphone. */
export const isOpen = (f: Feature, own: { seasons: Season[]; photos: Photo[] }, features: Record<Feature, boolean> = FEATURES): boolean =>
  features[f] || (f === 'seasons' && own.seasons.length > 0) || (f === 'photos' && own.photos.length > 0);
