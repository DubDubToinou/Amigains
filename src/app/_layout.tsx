import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type Href } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, useColorScheme } from 'react-native';

import { onAuth } from '@/lib/auth';
import { syncHealth } from '@/lib/health-sync';
import { claimInvites } from '@/lib/invite';
import { syncFace } from '@/lib/looks';
import { onNotificationTap } from '@/lib/notify';
import { usePremium } from '@/lib/premium';
import { startPurchases } from '@/lib/purchases';
import { pushRopeProgress } from '@/lib/rope-goal';
import { syncWorkouts } from '@/lib/sync';
import { loadStore, useStore } from '@/store/store';
import { usePremiumWeek } from '@/ui/hooks';
import { useReminders } from '@/ui/reminders';
import { useReviewPrompt } from '@/ui/review';
import { FONT, useColors } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

const sync = () => void syncWorkouts().then(pushRopeProgress).then(claimInvites).then(syncFace).catch(() => {}); // Hors ligne : on réessaiera plus tard.

/** Seuls écrans qu'une notification peut ouvrir. */
const TAPPED: Href[] = ['/', '/morning', '/evening', '/stats', '/supplements', '/invite'];

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const c = useColors();
  const [fonts, fontError] = useFonts({ Gabarito_400Regular, Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold });
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.settings.onboarded);
  const workouts = useStore((s) => s.workouts);
  const faceDirty = useStore((s) => s.faceDirty);
  const healthLinked = useStore((s) => s.healthLinked);
  const { locked } = usePremium();
  const shown = ready && (fonts || !!fontError);

  useEffect(() => {
    void loadStore();
    startPurchases();
    return onAuth(sync);
  }, []);

  useEffect(() => {
    if (shown) SplashScreen.hide();
  }, [shown]);

  // Avatar, photo de profil ou visibilité modifiés. Un changement pendant l'envoi relance un tour.
  useEffect(() => {
    if (ready && faceDirty) void syncFace().catch(() => {});
  }, [ready, faceDirty]);

  // Après chaque séance ajoutée ou supprimée : sauvegarde sur le compte.
  useEffect(() => {
    if (!ready) return;
    sync();
  }, [ready, workouts]);

  useReminders();
  usePremiumWeek();
  useReviewPrompt();
  useEffect(() => {
    if (!shown || !onboarded) return;
    return onNotificationTap((url) => {
      if ((TAPPED as string[]).includes(url)) router.navigate(url as Href);
    });
  }, [shown, onboarded]);

  // À chaque retour dans l'app, on relit les mesures de la montre.
  useEffect(() => {
    if (!ready || !healthLinked || locked) return;
    const read = () => void syncHealth().catch(() => {}); // Autorisation retirée ou app Santé absente : l'écran dédié l'explique.
    read();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') read(); });
    return () => sub.remove();
  }, [ready, healthLinked, locked]);

  if (!shown) return null;
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, background: c.bg, card: c.surface, text: c.text, border: c.line, primary: c.accent },
      }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontFamily: FONT.heading, fontSize: 20 },
          headerBackButtonDisplayMode: 'minimal',
          headerShadowVisible: false,
        }}>
        <Stack.Protected guard={!onboarded}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={onboarded}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Accueil' }} />
          <Stack.Screen name="session" options={{ title: 'Séance', gestureEnabled: false }} />
          <Stack.Screen name="pick" options={{ title: 'Ajouter des exercices', presentation: 'modal' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: 'Exercice' }} />
          <Stack.Screen name="workout/[id]" options={{ title: 'Séance terminée' }} />
          <Stack.Screen name="history" options={{ title: 'Historique' }} />
          <Stack.Screen name="rewards" options={{ title: 'Récompenses' }} />
          <Stack.Screen name="routine/[id]" options={{ title: 'Mon programme' }} />
          <Stack.Screen name="goal-new" options={{ title: 'Nouvel objectif', presentation: 'modal' }} />
          <Stack.Screen name="goal/[id]" options={{ title: 'Mon chemin' }} />
          <Stack.Screen name="check" options={{ title: 'Météo du corps', presentation: 'modal' }} />
          <Stack.Screen name="comeback" options={{ title: 'Retour' }} />
          <Stack.Screen name="firsts" options={{ title: 'Premières fois' }} />
          <Stack.Screen name="season/index" options={{ title: 'Ma saison' }} />
          <Stack.Screen name="season/[id]" options={{ title: 'Le film' }} />
          <Stack.Screen name="plateau/[id]" options={{ title: 'Progression' }} />
          <Stack.Screen name="insights" options={{ title: 'Mes habitudes' }} />
          <Stack.Screen name="pause" options={{ title: 'Pause' }} />
          <Stack.Screen name="rest-day" options={{ title: 'Repos' }} />
          <Stack.Screen name="protein" options={{ title: 'Repère protéines' }} />
          <Stack.Screen name="meals" options={{ title: 'Mes repas' }} />
          <Stack.Screen name="scan" options={{ title: 'Scanner un produit', presentation: 'modal' }} />
          <Stack.Screen name="supplements" options={{ title: 'Mes compléments' }} />
          <Stack.Screen name="supplement/[id]" options={{ title: 'Complément', presentation: 'modal' }} />
          <Stack.Screen name="slim" options={{ title: 'Finesse' }} />
          <Stack.Screen name="evening" options={{ title: 'Ma soirée' }} />
          <Stack.Screen name="morning" options={{ title: 'Mon matin' }} />
          <Stack.Screen name="training" options={{ title: 'Mes jours' }} />
          <Stack.Screen name="notifications" options={{ title: 'Notifications' }} />
          <Stack.Screen name="photos/index" options={{ title: 'Mes photos' }} />
          <Stack.Screen name="photos/new" options={{ title: 'Photo du mois' }} />
          <Stack.Screen name="photos/compare" options={{ title: 'Avant et après' }} />
          <Stack.Screen name="photo-session/[id]" options={{ title: 'Photo de séance' }} />
          <Stack.Screen name="premium" options={{ title: 'Premium' }} />
          <Stack.Screen name="shop" options={{ title: 'Boutique' }} />
          <Stack.Screen name="bet" options={{ title: 'Mise sur toi' }} />
          <Stack.Screen name="rope" options={{ title: 'Ma cordée' }} />
          <Stack.Screen name="duel/new" options={{ title: 'Nouveau duel', presentation: 'modal' }} />
          <Stack.Screen name="duel/[id]" options={{ title: 'Duel' }} />
          <Stack.Screen name="live/new" options={{ title: 'S’entraîner à deux', presentation: 'modal' }} />
          <Stack.Screen name="live/[id]" options={{ title: 'Séance à deux' }} />
          <Stack.Screen name="relay/new" options={{ title: 'Nouveau relais', presentation: 'modal' }} />
          <Stack.Screen name="relay/[id]" options={{ title: 'Le relais' }} />
          <Stack.Screen name="gym" options={{ title: 'Ma salle' }} />
          <Stack.Screen name="circle" options={{ title: 'Mon cercle' }} />
          <Stack.Screen name="health" options={{ title: 'Ma montre' }} />
          <Stack.Screen name="profile" options={{ title: 'Profil' }} />
          <Stack.Screen name="avatar" options={{ title: 'Mon avatar' }} />
          <Stack.Screen name="zone/[id]" options={{ title: 'Zone' }} />
          <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
          <Stack.Screen name="sign-in" options={{ title: 'Connexion', presentation: 'modal' }} />
          <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
          <Stack.Screen name="profile-edit" options={{ title: 'Mon profil public', presentation: 'modal' }} />
          <Stack.Screen name="post-new" options={{ title: 'Publier', presentation: 'modal' }} />
          <Stack.Screen name="post/[id]" options={{ title: 'Publication' }} />
          <Stack.Screen name="user/[id]" options={{ title: 'Profil' }} />
          <Stack.Screen name="invite" options={{ title: 'Inviter des amis' }} />
          <Stack.Screen name="people" options={{ title: 'Trouver des amis' }} />
          <Stack.Screen name="challenge-new" options={{ title: 'Nouveau défi', presentation: 'modal' }} />
          <Stack.Screen name="challenge/[id]" options={{ title: 'Défi' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
