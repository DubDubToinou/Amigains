import raw from './exercises.json';

export type Zone =
  | 'pectoraux' | 'dos' | 'epaules' | 'bras' | 'avant-bras'
  | 'abdos' | 'cuisses' | 'mollets' | 'cardio' | 'cou';

export type Equipment =
  | 'poids-du-corps' | 'halteres' | 'barre' | 'barre-ez' | 'poulie' | 'machine' | 'smith'
  | 'elastique' | 'kettlebell' | 'leste' | 'ballon' | 'medecine-ball' | 'machine-cardio' | 'accessoire';

export type Exercise = {
  id: string;
  name: string;
  /** Nom anglais d'origine, utile pour la recherche. */
  en: string;
  zone: Zone;
  muscle: string;
  secondary: string[];
  equipment: Equipment;
  mode: 'reps' | 'time';
  stretch: boolean;
  steps: string[];
};

export const EXERCISES = raw as Exercise[];

export const ZONES: Record<Zone, string> = {
  pectoraux: 'Pectoraux', dos: 'Dos', epaules: 'Épaules', bras: 'Bras', cuisses: 'Cuisses et fessiers',
  abdos: 'Abdos', mollets: 'Mollets', 'avant-bras': 'Avant-bras', cardio: 'Cardio', cou: 'Cou',
};

export const EQUIPMENTS: Record<Equipment, string> = {
  'poids-du-corps': 'Poids du corps', halteres: 'Haltères', barre: 'Barre', machine: 'Machine',
  poulie: 'Poulie', smith: 'Smith machine', 'barre-ez': 'Barre EZ', kettlebell: 'Kettlebell',
  elastique: 'Élastique', leste: 'Lesté', ballon: 'Ballon et Bosu', 'medecine-ball': 'Médecine-ball',
  'machine-cardio': 'Machine cardio', accessoire: 'Accessoire',
};

const WITH_MACHINE: Equipment[] = ['machine', 'poulie', 'smith', 'machine-cardio'];
export const isMachine = (e: Exercise) => WITH_MACHINE.includes(e.equipment);

/** Exercices les plus courants, affichés en premier quand rien n'est recherché. */
const COMMON = [
  '25', '43', '32', '652', '27', '91', '289', '314', '47', '85', '739', '198', '861', '334', '31',
  '294', '313', '200', '662', '251', '585', '599', '586', '605', '594', '577', '596', '603', '743',
  '1460', '336', '410', '1409', '227', '203', '60', '70', '95', '406', '292', '405', '1326', '489',
  '597', '598', '472', '274', '687', '276', '630', '1160', '685', '2138', '2612', '1760', '549', '117', '42',
];

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
const commonRank = new Map(COMMON.map((id, i) => [id, i]));

export const getExercise = (id: string): Exercise | undefined => byId.get(id);
export const exerciseName = (id: string) => byId.get(id)?.name ?? 'Exercice inconnu';

export const normalize = (s: string) =>
  s.toLowerCase().replace(/œ/g, 'oe').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

const haystack = new Map(
  EXERCISES.map((e) => [
    e.id,
    normalize(
      [e.name, e.en, e.muscle, ZONES[e.zone], EQUIPMENTS[e.equipment], e.stretch ? 'etirement' : ''].join(' '),
    ),
  ]),
);
const plainName = new Map(EXERCISES.map((e) => [e.id, normalize(e.name)]));

export type Filters = {
  query?: string;
  zone?: Zone | null;
  equipment?: Equipment | null;
  /** « machine » : avec machine ; « libre » : sans machine. */
  kind?: 'machine' | 'libre' | null;
  favorites?: string[] | null;
};

export function searchExercises({ query = '', zone, equipment, kind, favorites }: Filters): Exercise[] {
  // « pompes » doit trouver « Pompe » : le pluriel est retiré des mots assez longs.
  const words = normalize(query).split(' ').filter(Boolean).map((w) => (w.length > 4 ? w.replace(/s$/, '') : w));
  const rank = (e: Exercise) => {
    const common = commonRank.get(e.id) ?? 1000;
    if (!words.length) return common;
    const name = plainName.get(e.id)!;
    const phrase = words.join(' ');
    // Le nom qui commence par la recherche passe avant celui qui la contient ailleurs.
    return (name === phrase ? 0 : name.startsWith(phrase) ? 2000 : name.includes(phrase) ? 4000 : 6000) + common;
  };
  return EXERCISES.filter((e) => {
    if (zone && e.zone !== zone) return false;
    if (equipment && e.equipment !== equipment) return false;
    if (kind === 'machine' && !isMachine(e)) return false;
    if (kind === 'libre' && isMachine(e)) return false;
    if (favorites && !favorites.includes(e.id)) return false;
    const text = haystack.get(e.id)!;
    return words.every((w) => text.includes(w));
  })
    .map((e) => ({ e, r: rank(e) }))
    .sort((a, b) => a.r - b.r)
    .map(({ e }) => e);
}
