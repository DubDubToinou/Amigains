import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type Href } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Appearance, AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { refreshLanguage, tr, useLanguage } from '@/i18n';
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
import { CoinBurst } from '@/ui/coin-burst';
import { usePremiumWeek } from '@/ui/hooks';
import { OpeningScreen } from '@/ui/opening';
import { useReminders } from '@/ui/reminders';
import { useRestEnd } from '@/ui/rest-end';
import { useReviewPrompt } from '@/ui/review';
import { FONT, useColors, useDark } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 120 }); // L'ouverture animée prend le relais sur la même image.

const sync = () => void syncWorkouts().then(pushRopeProgress).then(claimInvites).then(syncFace).catch(() => {}); // Hors ligne : on réessaiera plus tard.

/** Seuls écrans qu'une notification peut ouvrir. */
const TAPPED: Href[] = ['/', '/morning', '/evening', '/stats', '/supplements', '/invite'];

export default function RootLayout() {
  const dark = useDark();
  const c = useColors();
  const [fonts, fontError] = useFonts({ Gabarito_400Regular, Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold });
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.settings.onboarded);
  const workouts = useStore((s) => s.workouts);
  const faceDirty = useStore((s) => s.faceDirty);
  const healthLinked = useStore((s) => s.healthLinked);
  const theme = useStore((s) => s.settings.theme);
  const { locked } = usePremium();
  const language = useLanguage();
  const [opening, setOpening] = useState(true);
  const shown = ready && (fonts || !!fontError);

  useEffect(() => {
    void loadStore();
    startPurchases();
    return onAuth(sync);
  }, []);

  // Clavier, menus et fenêtres du téléphone suivent aussi le thème choisi. Le web n'a pas cette fonction.
  useEffect(() => {
    if (ready && Platform.OS !== 'web') Appearance.setColorScheme(theme);
  }, [ready, theme]);

  // Avatar, photo de profil ou visibilité modifiés. Un changement pendant l'envoi relance un tour.
  useEffect(() => {
    if (ready && faceDirty) void syncFace().catch(() => {});
  }, [ready, faceDirty]);

  // Après chaque séance ajoutée ou supprimée : sauvegarde sur le compte.
  useEffect(() => {
    if (!ready) return;
    sync();
  }, [ready, workouts]);

  // Android peut changer de langue sans fermer l'app.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refreshLanguage(); });
    return () => sub.remove();
  }, []);

  useReminders();
  usePremiumWeek();
  useReviewPrompt();
  useRestEnd();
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

  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider
        value={{
          ...base,
          colors: { ...base.colors, background: c.bg, card: c.surface, text: c.text, border: c.line, primary: c.accent },
        }}>
        <StatusBar style={dark || opening ? 'light' : 'dark'} />
        {shown && <Screens key={language} onboarded={onboarded} />}
        <CoinBurst />
        {opening && <OpeningScreen ready={shown} onEnd={() => setOpening(false)} />}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/** Une autre langue redessine tous les écrans, sinon ceux déjà ouverts garderaient leurs anciens textes. */
function Screens({ onboarded }: { onboarded: boolean }) {
  return (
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
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: tr('Accueil') }} />
        <Stack.Screen name="session" options={{ title: tr('Séance'), gestureEnabled: false }} />
        <Stack.Screen name="pick" options={{ title: tr('Ajouter des exercices'), presentation: 'modal' }} />
        <Stack.Screen name="exercise/[id]" options={{ title: tr('Exercice') }} />
        <Stack.Screen name="workout/[id]" options={{ title: tr('Séance terminée') }} />
        <Stack.Screen name="history" options={{ title: tr('Historique') }} />
        <Stack.Screen name="rewards" options={{ title: tr('Récompenses') }} />
        <Stack.Screen name="routine/[id]" options={{ title: tr('Mon programme') }} />
        <Stack.Screen name="goal-new" options={{ title: tr('Nouvel objectif'), presentation: 'modal' }} />
        <Stack.Screen name="goal/[id]" options={{ title: tr('Mon chemin') }} />
        <Stack.Screen name="check" options={{ title: tr('Météo du corps'), presentation: 'modal' }} />
        <Stack.Screen name="comeback" options={{ title: tr('Retour') }} />
        <Stack.Screen name="firsts" options={{ title: tr('Premières fois') }} />
        <Stack.Screen name="season/index" options={{ title: tr('Ma saison') }} />
        <Stack.Screen name="season/[id]" options={{ title: tr('Le film') }} />
        <Stack.Screen name="plateau/[id]" options={{ title: tr('Progression') }} />
        <Stack.Screen name="insights" options={{ title: tr('Mes habitudes') }} />
        <Stack.Screen name="pause" options={{ title: tr('Pause') }} />
        <Stack.Screen name="rest-day" options={{ title: tr('Repos') }} />
        <Stack.Screen name="protein" options={{ title: tr('Repère protéines') }} />
        <Stack.Screen name="meals" options={{ title: tr('Mes repas') }} />
        <Stack.Screen name="scan" options={{ title: tr('Scanner un produit'), presentation: 'modal' }} />
        <Stack.Screen name="supplements" options={{ title: tr('Mes compléments') }} />
        <Stack.Screen name="supplement/[id]" options={{ title: tr('Complément'), presentation: 'modal' }} />
        <Stack.Screen name="slim" options={{ title: tr('Finesse') }} />
        <Stack.Screen name="evening" options={{ title: tr('Ma soirée') }} />
        <Stack.Screen name="morning" options={{ title: tr('Mon matin') }} />
        <Stack.Screen name="training" options={{ title: tr('Mes jours') }} />
        <Stack.Screen name="notifications" options={{ title: tr('Notifications') }} />
        <Stack.Screen name="photos/index" options={{ title: tr('Mes photos') }} />
        <Stack.Screen name="photos/new" options={{ title: tr('Photo du mois') }} />
        <Stack.Screen name="photos/compare" options={{ title: tr('Avant et après') }} />
        <Stack.Screen name="photo-session/[id]" options={{ title: tr('Photo de séance') }} />
        <Stack.Screen name="premium" options={{ title: tr('Premium') }} />
        <Stack.Screen name="shop" options={{ title: tr('Boutique') }} />
        <Stack.Screen name="bet" options={{ title: tr('Mise sur toi') }} />
        <Stack.Screen name="rope" options={{ title: tr('Ma cordée') }} />
        <Stack.Screen name="duel/new" options={{ title: tr('Nouveau duel'), presentation: 'modal' }} />
        <Stack.Screen name="duel/[id]" options={{ title: tr('Duel') }} />
        <Stack.Screen name="live/new" options={{ title: tr('S’entraîner à deux'), presentation: 'modal' }} />
        <Stack.Screen name="live/[id]" options={{ title: tr('Séance à deux') }} />
        <Stack.Screen name="relay/new" options={{ title: tr('Nouveau relais'), presentation: 'modal' }} />
        <Stack.Screen name="relay/[id]" options={{ title: tr('Le relais') }} />
        <Stack.Screen name="gym" options={{ title: tr('Ma salle') }} />
        <Stack.Screen name="circle" options={{ title: tr('Mon cercle') }} />
        <Stack.Screen name="health" options={{ title: tr('Ma montre') }} />
        <Stack.Screen name="profile" options={{ title: tr('Profil') }} />
        <Stack.Screen name="avatar" options={{ title: tr('Mon avatar') }} />
        <Stack.Screen name="zone/[id]" options={{ title: tr('Zone') }} />
        <Stack.Screen name="settings" options={{ title: tr('Réglages') }} />
        <Stack.Screen name="sign-in" options={{ title: tr('Connexion'), presentation: 'modal' }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="profile-edit" options={{ title: tr('Mon profil public'), presentation: 'modal' }} />
        <Stack.Screen name="post-new" options={{ title: tr('Publier'), presentation: 'modal' }} />
        <Stack.Screen name="post/[id]" options={{ title: tr('Publication') }} />
        <Stack.Screen name="likes/[id]" options={{ title: tr('J’aime') }} />
        <Stack.Screen name="user/[id]" options={{ title: tr('Profil') }} />
        <Stack.Screen name="invite" options={{ title: tr('Inviter des amis') }} />
        <Stack.Screen name="people" options={{ title: tr('Trouver des amis') }} />
        <Stack.Screen name="challenge-new" options={{ title: tr('Nouveau défi'), presentation: 'modal' }} />
        <Stack.Screen name="challenge/[id]" options={{ title: tr('Défi') }} />
      </Stack.Protected>
    </Stack>
  );
}
