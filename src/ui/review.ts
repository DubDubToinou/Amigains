import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { askReview, AWAY_MS, canAskReview, reviewDue } from '@/lib/review';
import { countOpen, getState, setReviewAsked, useStore } from '@/store/store';

/** Le temps que l'accueil s'affiche et que la personne s'y retrouve. */
const DELAY = 2500;

/** Compte les ouvertures et propose de noter l'app, seulement sur l'accueil et hors séance. */
export function useReviewPrompt() {
  const ready = useStore((s) => s.ready);
  const active = useStore((s) => !!s.active);
  const opens = useStore((s) => s.opens);
  const home = usePathname() === '/';
  const [awake, setAwake] = useState(true);

  useEffect(() => {
    if (!ready) return;
    countOpen();
    let left: number | null = null;
    const sub = AppState.addEventListener('change', (s) => {
      setAwake(s === 'active');
      if (s === 'background') left = Date.now();
      if (s !== 'active' || left === null) return;
      if (Date.now() - left >= AWAY_MS) countOpen();
      left = null;
    });
    return () => sub.remove();
  }, [ready]);

  useEffect(() => {
    if (!ready || !home || active || !awake || !reviewDue(getState(), Date.now())) return;
    const timer = setTimeout(() => {
      void (async () => {
        if (!(await canAskReview())) return;
        const before = getState().reviewAskedAt;
        // Noté avant : sur Android, fermer la fenêtre ramène dans l'app et relancerait la demande.
        setReviewAsked(Date.now());
        // Magasin injoignable : on réessaiera plus tard.
        await askReview().catch(() => setReviewAsked(before));
      })().catch(() => {});
    }, DELAY);
    return () => clearTimeout(timer);
  }, [ready, home, active, awake, opens]);
}
