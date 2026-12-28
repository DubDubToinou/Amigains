/** Largeurs du nom et du logo seul dans un en-tête, en points. */
export const NAME_WIDTH = 104;
export const MARK_WIDTH = 27;
export const BRAND_GAP = 8;

/** Largeur prudente d'une lettre du titre (Gabarito 700, taille 20) : mieux vaut le logo seul qu'un titre coupé. */
const LETTER = 11.5;
/** Flèche de retour et marges à gauche du titre. */
const BACK = 76;
const EDGE = 16;

/** Le nom entier tient-il à droite du titre ? `centered` : iPhone, où le titre est au milieu. `action` : largeur du bouton de l'écran. */
export function nameFits({ width, title, action = 0, fontScale = 1, centered }: {
  width: number; title: string; action?: number; fontScale?: number; centered: boolean;
}): boolean {
  const text = title.length * LETTER * fontScale;
  const free = centered ? (width - text) / 2 : width - BACK - text;
  return free - EDGE - BRAND_GAP - (action ? action + BRAND_GAP : 0) >= NAME_WIDTH;
}
