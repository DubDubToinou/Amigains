import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import { useLanguage } from '@/i18n';
import { useAuth } from '@/lib/auth';
import type { MorningData } from '@/lib/morning';
import { askPermission, syncTopic } from '@/lib/notify';
import { eveningReminders, inviteReminder, morningReminders, trainingReminders, weeklyReminder } from '@/lib/reminders';
import { usePremium } from '@/lib/premium';
import { supplementReminders } from '@/lib/supplements';
import { updateSettings, useStore } from '@/store/store';
import { useLife } from '@/ui/hooks';

/** Ce que regarde le bilan du matin. */
export function useMorningData(): MorningData {
  const workouts = useStore((s) => s.workouts);
  const settings = useStore((s) => s.settings);
  const routines = useStore((s) => s.routines);
  const seasons = useStore((s) => s.seasons);
  const goals = useStore((s) => s.goals);
  const health = useStore((s) => s.health);
  const schedule = useStore((s) => s.schedule);
  const slots = useStore((s) => s.slots);
  const life = useLife();
  return useMemo(
    () => ({ ...life, workouts, settings, routines, seasons, goals, health, schedule, slots }),
    [life, workouts, settings, routines, seasons, goals, health, schedule, slots],
  );
}

/** Tient à jour toutes les notifications prévues : à chaque changement utile et à chaque retour dans l'app. */
export function useReminders() {
  const ready = useStore((s) => s.ready);
  const evenings = useStore((s) => s.evenings);
  const supplements = useStore((s) => s.supplements);
  const intakes = useStore((s) => s.intakes);
  const invitedAt = useStore((s) => s.invitedAt);
  const signedIn = !!useAuth().session;
  const data = useMorningData();
  const { locked } = usePremium();
  const language = useLanguage(); // Les notifications déjà prévues se réécrivent dans la nouvelle langue.
  const [visit, setVisit] = useState(0);
  const { onboarded, notificationsAsked } = data.settings;
  // Les notifications sont actives au départ, mais le téléphone exige un accord : demandé une fois, après l'accueil.
  useEffect(() => {
    if (!ready || !onboarded || notificationsAsked) return;
    updateSettings({ notificationsAsked: true });
    void askPermission().then((ok) => { if (ok) setVisit((n) => n + 1); }).catch(() => {});
  }, [ready, onboarded, notificationsAsked]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') setVisit((n) => n + 1); });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!ready) return;
    const now = Date.now();
    syncTopic('matin', morningReminders(data, now, locked));
    syncTopic('rappel', trainingReminders(data, now, locked));
    syncTopic('semaine', weeklyReminder(data, now));
  }, [ready, data, visit, locked, language]);
  useEffect(() => {
    if (ready) syncTopic('soiree', locked ? [] : eveningReminders(data, evenings, Date.now()));
  }, [ready, data, evenings, visit, locked, language]);
  useEffect(() => {
    if (ready) syncTopic('amis', signedIn ? inviteReminder(data, invitedAt, Date.now()) : []);
  }, [ready, data, invitedAt, signedIn, visit, language]);
  useEffect(() => {
    if (ready) syncTopic('complement', locked ? [] : supplementReminders(supplements, intakes, data.workouts, Date.now()));
  }, [ready, supplements, intakes, data.workouts, visit, locked, language]);
}
