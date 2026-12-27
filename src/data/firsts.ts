import { localized } from '@/i18n';

/** Une étape se valide toute seule quand une séance le prouve, ou à la main. */
export type Step = {
  id: string;
  label: string;
  exerciseId?: string;
  /** Exercices acceptés comme preuve, et ce qu'il faut y réussir. `bodyweight` : part du poids de corps. */
  proof?: { exerciseIds: string[]; reps?: number; seconds?: number; bodyweight?: number };
};
export type Track = { id: string; title: string; hint: string; steps: Step[] };

const auto = (id: string, label: string, exerciseIds: string[], need: { reps?: number; seconds?: number; bodyweight?: number }): Step => ({
  id, label, exerciseId: exerciseIds[0], proof: { exerciseIds, ...need },
});
const PULL = ['652', '674', '1429', '1763', '627'];

/** L'ordre compte : la dernière étape est la « première fois ». */
export const TRACKS: Track[] = localized([
  {
    id: 'traction', title: 'Ta première traction', hint: 'De la suspension à la vraie, sans aide',
    steps: [
      { id: 'traction-1', label: 'Tenir suspendu 30 secondes' },
      { id: 'traction-2', label: 'Descendre en 5 secondes, 3 fois', exerciseId: '652' },
      auto('traction-3', '8 tractions avec élastique', ['970'], { reps: 8 }),
      { id: 'traction-4', label: '3 tractions, élastique léger', exerciseId: '970' },
      auto('traction-5', 'La vraie, sans aide', PULL, { reps: 1 }),
    ],
  },
  {
    id: 'pompes', title: 'Dix pompes d’affilée', hint: 'Du mur jusqu’au sol',
    steps: [
      auto('pompes-1', '15 pompes contre un mur', ['659', '658'], { reps: 15 }),
      auto('pompes-2', '10 pompes inclinées', ['493', '3785'], { reps: 10 }),
      auto('pompes-3', '10 pompes sur les genoux', ['3211'], { reps: 10 }),
      auto('pompes-4', 'Ta première pompe complète', ['662'], { reps: 1 }),
      auto('pompes-5', '10 pompes d’affilée', ['662'], { reps: 10 }),
    ],
  },
  {
    id: 'squat', title: 'Soulever ton poids au squat', hint: 'Avec ta dernière pesée comme repère',
    steps: [
      auto('squat-1', 'La moitié de ton poids', ['43'], { bodyweight: 0.5 }),
      auto('squat-2', 'Les trois quarts', ['43'], { bodyweight: 0.75 }),
      auto('squat-3', 'Ton poids entier', ['43'], { bodyweight: 1 }),
    ],
  },
  {
    id: 'pistol', title: 'Un squat sur une jambe', hint: 'Force, équilibre et patience',
    steps: [
      auto('pistol-1', '20 fentes marchées', ['1460'], { reps: 20 }),
      { id: 'pistol-2', label: 'S’asseoir sur un banc avec une jambe, 5 fois', exerciseId: '1476' },
      { id: 'pistol-3', label: 'Descendre en 5 secondes sur une jambe', exerciseId: '1759' },
      auto('pistol-4', 'Le squat complet, de chaque côté', ['1759'], { reps: 1 }),
    ],
  },
  {
    id: 'dips', title: 'Ton premier dips', hint: 'Du banc aux barres parallèles',
    steps: [
      auto('dips-1', '12 dips sur banc', ['129'], { reps: 12 }),
      auto('dips-2', '8 dips assistés', ['9', '2364'], { reps: 8 }),
      auto('dips-3', 'Un dips aux barres', ['251', '814', '2363'], { reps: 1 }),
      auto('dips-4', '8 dips d’affilée', ['251', '814', '2363'], { reps: 8 }),
    ],
  },
], ['title', 'hint', 'label']);
export const STEP_COINS = 30;
export const FIRST_COINS = 200;
