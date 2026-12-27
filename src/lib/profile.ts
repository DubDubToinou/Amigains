import { localized } from '@/i18n';

import type { Objective } from './types';

export type Profile = 'musculation' | 'fitness' | 'bienetre';

/** Ton et contenu proposés selon l'objectif choisi. */
export const profileOf = (o: Objective): Profile =>
  o === 'muscle' || o === 'force' ? 'musculation' : o === 'bienetre' ? 'bienetre' : 'fitness';

export const PROFILES: Record<Profile, string> = localized({ musculation: 'Musculation', fitness: 'Fitness', bienetre: 'Bien-être' });
