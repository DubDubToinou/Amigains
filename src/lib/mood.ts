import { getExercise } from '@/data/catalog';
import { tr } from '@/i18n';

import type { ActiveWorkout, Check, WorkoutExercise } from './types';
import { roundKg } from './workout';

export type Plan = {
  level: 'normal' | 'leger' | 'court';
  title: string;
  text: string;
  /** Séries retirées par exercice et facteur appliqué aux charges. */
  dropSets: number;
  factor: number;
};

export function planFor(c: Pick<Check, 'sleep' | 'energy' | 'sore'>): Plan {
  const strain = (c.sleep === 1 ? 1 : 0) + (c.energy === 1 ? 1 : 0) + (c.sore === 3 ? 1 : 0);
  if (strain >= 2)
    return {
      level: 'court', title: tr('On fait court'), dropSets: 2, factor: 0.9,
      text: tr('Deux séries de moins et 10 % en moins sur les charges. Venir suffit, aujourd’hui.'),
    };
  if (strain === 1)
    return {
      level: 'leger', title: tr('On allège'), dropSets: 1, factor: 0.95,
      text: tr('Une série de moins et 5 % en moins sur les charges.'),
    };
  return {
    level: 'normal', title: tr('Feu vert'), dropSets: 0, factor: 1,
    text: tr('Rien à changer : ta séance reste comme prévu.'),
  };
}

/**
 * Applique le plan aux séries qui restent à faire. Les exercices dont la zone principale est
 * très courbaturée sont mis de côté, sauf s'ils sont déjà commencés.
 */
export function adapt(a: Pick<ActiveWorkout, 'exercises'>, c: Check): { exercises: WorkoutExercise[]; aside: string[] } {
  const plan = planFor(c);
  const aside: string[] = [];
  const exercises = a.exercises.flatMap((e) => {
    const zone = getExercise(e.exerciseId)?.zone;
    const started = e.sets.some((s) => s.done);
    if (!started && c.sore === 3 && zone && c.zones.includes(zone)) {
      aside.push(e.exerciseId);
      return [];
    }
    if (plan.level === 'normal') return [e];
    // On garde au moins deux séries de travail par exercice.
    let spare = Math.min(plan.dropSets, Math.max(0, e.sets.filter((s) => s.kind === 'work').length - 2));
    const sets = [...e.sets].reverse().filter((s) => {
      if (spare > 0 && !s.done && s.kind === 'work') return void spare--;
      return true;
    });
    return [{
      ...e,
      sets: sets.reverse().map((s) => (s.done || !s.kg ? s : { ...s, kg: Math.min(s.kg, roundKg(s.kg * plan.factor)) })),
    }];
  });
  return { exercises, aside };
}
