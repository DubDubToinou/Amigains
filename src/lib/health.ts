import type { HealthDay } from './types';

/** Ni web ni autre plateforme : seuls iOS (Apple Santé) et Android (Health Connect) donnent ces mesures. */
export type HealthAccess = 'ok' | 'refused' | 'missing';
export const HEALTH_SOURCE: string | null = null;
export const connectHealth = async (): Promise<HealthAccess> => 'missing';
export const readHealth = async (_days: string[]): Promise<HealthDay[]> => [];
export const openHealthSettings = () => {};
