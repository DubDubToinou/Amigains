import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { errorText } from '@/lib/community';
import { dayKey, dayTime } from '@/lib/format';
import { computeProgress, type Life } from '@/lib/game';
import { useStore } from '@/store/store';

export function useNow(everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/** Tout ce qui compte dans le jeu en dehors des séances. */
export function useLife(): Life {
  const pauses = useStore((s) => s.pauses);
  const purchases = useStore((s) => s.purchases);
  const bets = useStore((s) => s.bets);
  const rests = useStore((s) => s.rests);
  const bonuses = useStore((s) => s.bonuses);
  const steps = useStore((s) => s.steps);
  const weights = useStore((s) => s.weights);
  return useMemo(() => ({ pauses, purchases, bets, rests, bonuses, steps, weights }), [pauses, purchases, bets, rests, bonuses, steps, weights]);
}

/** Progression du jour. Recalculée quand l'historique ou l'objectif change, et au changement de jour. */
export function useProgress() {
  const workouts = useStore((s) => s.workouts);
  const settings = useStore((s) => s.settings);
  const life = useLife();
  const today = dayKey(useNow(60000));
  return useMemo(() => computeProgress(workouts, settings, dayTime(today), life), [workouts, settings, today, life]);
}

/** Charge des données à chaque retour sur l'écran, et quand `key` change. */
export function useLoad<T>(load: () => Promise<T>, key: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(load);
  const turn = useRef(0);
  useEffect(() => {
    latest.current = load;
  });
  const reload = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const next = await latest.current();
      if (mine !== turn.current) return; // Une demande plus récente a pris le relais.
      setData(next);
      setError(null);
    } catch (e) {
      if (mine === turn.current) setError(errorText(e));
    }
  }, []);
  useFocusEffect(
    // `key` relance le chargement quand la personne, le filtre ou la page change.
    useCallback(() => {
      void reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reload, key]),
  );
  return { data, setData, error, reload };
}
