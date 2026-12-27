import type { Settings } from './types';

/** Nombre de séances visé la semaine commençant à `week`. */
export function targetFor(settings: Pick<Settings, 'weeklyTarget' | 'weeklyTargets'>, week: number): number {
  const known = settings.weeklyTargets.filter((t) => t.from <= week).at(-1);
  return known?.target ?? settings.weeklyTarget;
}
