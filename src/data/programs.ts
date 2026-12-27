import { localized } from '@/i18n';
import type { Objective } from '@/lib/types';

/** Repères de séries, répétitions et repos appliqués aux programmes selon l'objectif. */
export const OBJECTIVES: Record<
  Objective,
  { label: string; hint: string; sets: number; reps: number; restSec: number }
> = localized({
  muscle: { label: 'Prendre du muscle', hint: '3 à 4 séries de 8 à 12, repos 90 s', sets: 4, reps: 10, restSec: 90 },
  force: { label: 'Gagner en force', hint: '5 séries de 3 à 6, repos 3 min', sets: 5, reps: 5, restSec: 180 },
  poids: { label: 'Perdre du poids', hint: '3 séries de 12 à 15, repos 60 s', sets: 3, reps: 15, restSec: 60 },
  forme: { label: 'Rester en forme', hint: '3 séries de 10 à 12, repos 75 s', sets: 3, reps: 12, restSec: 75 },
  bienetre: { label: 'Prendre soin de toi', hint: '2 séries de 12 sans forcer, repos 60 s', sets: 2, reps: 12, restSec: 60 },
}, ['label', 'hint']);

export type Program = {
  id: string;
  name: string;
  description: string;
  place: 'salle' | 'maison';
  exerciseIds: string[];
};

export const PROGRAMS: Program[] = [
  {
    id: 'full-body-machines', name: 'Corps entier, machines', place: 'salle',
    description: 'Pour débuter en salle avec des mouvements guidés.',
    exerciseIds: ['739', '577', '861', '603', '599', '276'],
  },
  {
    id: 'push', name: 'Poussée', place: 'salle',
    description: 'Pectoraux, épaules et triceps.',
    exerciseIds: ['25', '314', '405', '334', '200'],
  },
  {
    id: 'pull', name: 'Tirage', place: 'salle',
    description: 'Dos, arrière des épaules et biceps.',
    exerciseIds: ['652', '27', '198', '203', '31'],
  },
  {
    id: 'legs', name: 'Jambes', place: 'salle',
    description: 'Cuisses, fessiers et mollets.',
    exerciseIds: ['43', '85', '739', '585', '599', '605'],
  },
  {
    id: 'force-a', name: 'Force A', place: 'salle',
    description: 'Squat, développé couché et rowing lourds.',
    exerciseIds: ['43', '25', '27'],
  },
  {
    id: 'force-b', name: 'Force B', place: 'salle',
    description: 'Soulevé de terre, développé épaules et tractions.',
    exerciseIds: ['32', '91', '652'],
  },
  {
    id: 'maison', name: 'Maison sans matériel', place: 'maison',
    description: 'Corps entier, au poids du corps.',
    exerciseIds: ['662', '1460', '3561', '129', '276', '630'],
  },
];
