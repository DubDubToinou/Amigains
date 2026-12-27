import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import type { MorningData } from '@/lib/morning';
import { syncTopic } from '@/lib/notify';
import { eveningReminders, morningReminders, trainingReminder, weeklyReminder } from '@/lib/reminders';
import { supplementReminders } from '@/lib/supplements';
import { useStore } from '@/store/store';
import { useLife } from '@/ui/hooks';

/** Ce que regarde le bilan du matin. */
export function useMorningData(): MorningData {
  const workouts = useStore((s) => s.workouts);
  const settings = useStore((s) => s.settings);
  const routines = useStore((s) => s.routines);
  const seasons = useStore((s) => s.seasons);
  const checks = useStore((s) => s.checks);
  const health = useStore((s) => s.health);
  const life = useLife();
  return useMemo(
    () => ({ workouts, settings, life, routines, seasons, checks, health }),
    [workouts, settings, life, routines, seasons, checks, health],
  );
}

/** Tient à jour toutes les notifications prévues : à chaque changement utile et à chaque retour dans l'app. */
export function useReminders() {
  const ready = useStore((s) => s.ready);
  const evenings = useStore((s) => s.evenings);
  const supplements = useStore((s) => s.supplements);
  const intakes = useStore((s) => s.intakes);
  const data = useMorningData();
  const [visit, setVisit] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setVisit((n) => n + 1); });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!ready) return;
    const now = Date.now();
    syncTopic('matin', morningReminders(data, now));
    syncTopic('rappel', trainingReminder(data, now));
    syncTopic('semaine', weeklyReminder(data, now));
  }, [ready, data, visit]);
  useEffect(() => {
    if (ready) syncTopic('soiree', eveningReminders(data, evenings, Date.now()));
  }, [ready, data, evenings, visit]);
  useEffect(() => {
    if (ready) syncTopic('complement', supplementReminders(supplements, intakes, data.workouts, Date.now()));
  }, [ready, supplements, intakes, data.workouts, visit]);
}
