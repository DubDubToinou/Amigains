import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { errorText } from '@/lib/community';
import { currentPlan, withPlan } from '@/lib/daily';
import { isOpen, type Feature } from '@/lib/features';
import { dayKey, dayTime } from '@/lib/format';
import { computeProgress, type Life } from '@/lib/game';
import { premiumWeekEnd } from '@/lib/economy';
import { openQuests, setPremiumWeek, usePremium } from '@/lib/premium';
import type { DayPlan } from '@/lib/types';
import { useStore } from '@/store/store';

export function useNow(everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

/** Une fonction mise de côté reste ouverte à qui l'utilisait déjà. */
export const useFeature = (f: Feature) => useStore((s) => isOpen(f, s));

/** Ouvre puis referme la semaine de Premium achetée en jetons. À appeler une seule fois, à la racine. */
export function usePremiumWeek() {
  const purchases = useStore((s) => s.purchases);
  const now = useNow(60000);
  useEffect(() => {
    const end = premiumWeekEnd(purchases);
    setPremiumWeek(end > now ? end : null);
  }, [purchases, now]);
}

/** Défis adaptés du jour. */
export function useDayPlan(): DayPlan {
  const today = dayKey(useNow(60000));
  const workouts = useStore((s) => s.workouts);
  const settings = useStore((s) => s.settings);
  const goals = useStore((s) => s.goals);
  const weights = useStore((s) => s.weights);
  const checks = useStore((s) => s.checks);
  const pauses = useStore((s) => s.pauses);
  const rests = useStore((s) => s.rests);
  const evenings = useStore((s) => s.evenings);
  const plans = useStore((s) => s.plans);
  const schedule = useStore((s) => s.schedule);
  const slots = useStore((s) => s.slots);
  const { locked } = usePremium();
  return useMemo(
    () => openQuests(currentPlan({ workouts, settings, goals, weights, checks, pauses, rests, evenings, plans, schedule, slots }, today), locked),
    [workouts, settings, goals, weights, checks, pauses, rests, evenings, plans, schedule, slots, today, locked],
  );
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
  const checks = useStore((s) => s.checks);
  const evenings = useStore((s) => s.evenings);
  const saved = useStore((s) => s.plans);
  const plan = useDayPlan();
  return useMemo(
    () => ({ pauses, purchases, bets, rests, bonuses, steps, weights, checks, evenings, plans: withPlan(saved, plan) }),
    [pauses, purchases, bets, rests, bonuses, steps, weights, checks, evenings, saved, plan],
  );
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
