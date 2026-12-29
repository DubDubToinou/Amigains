import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider, type Href } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Appearance, AppState, Keyboard, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { refreshLanguage, tr, useLanguage } from '@/i18n';
import { onAuth } from '@/lib/auth';
import { syncBackup, watchBackup } from '@/lib/backup-sync';
import { syncHealth } from '@/lib/health-sync';
import { claimInvites } from '@/lib/invite';
import { syncFace } from '@/lib/looks';
import { onNotificationTap } from '@/lib/notify';
import { usePremium } from '@/lib/premium';
import { startPurchases } from '@/lib/purchases';
import { pushRopeProgress } from '@/lib/rope-goal';
import { syncWorkouts } from '@/lib/sync';
import { syncTerms } from '@/lib/terms';
import { loadStore, useStore } from '@/store/store';
import { branded } from '@/ui/brand';
import { CoinBurst } from '@/ui/coin-burst';
import { DialogHost } from '@/ui/dialog-host';
import { useFeature, usePremiumWeek } from '@/ui/hooks';
import { OpeningScreen } from '@/ui/opening';
import { useReminders } from '@/ui/reminders';
import { useRestEnd } from '@/ui/rest-end';
import { useReviewPrompt } from '@/ui/review';
import { FONT, useColors, useDark } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 120 }); // L'ouverture animée prend le relais sur la même image.

const sync = () => void syncWorkouts().then(() => syncTerms().then(syncBackup).catch(() => {})).then(pushRopeProgress).then(claimInvites).then(syncFace).catch(() => {}); // Hors ligne : on réessaiera plus tard.

/** Seuls écrans qu'une notification peut ouvrir. */
const TAPPED: Href[] = ['/', '/morning', '/evening', '/stats', '/supplements', '/invite', '/session'];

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
    const stops = [onAuth(sync), watchBackup()];
    return () => stops.forEach((stop) => stop());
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

  // Quitter l'app retire le focus du champ en cours, sinon le clavier se rouvrirait au retour.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'background') Keyboard.dismiss(); });
    return () => sub.remove();
  }, []);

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
      if ((TAPPED as string[]).includes(url) || url.startsWith('/live/')) router.navigate(url as Href);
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
        <DialogHost />
        {opening && <OpeningScreen ready={shown} onEnd={() => setOpening(false)} />}
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/** Une autre langue redessine tous les écrans, sinon ceux déjà ouverts garderaient leurs anciens textes. */
function Screens({ onboarded }: { onboarded: boolean }) {
  const open = {
    together: useFeature('together'), challenges: useFeature('challenges'), meals: useFeature('meals'), seasons: useFeature('seasons'),
    photos: useFeature('photos'), analyses: useFeature('analyses'), slim: useFeature('slim'), bets: useFeature('bets'),
  };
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
        <Stack.Screen name="session" options={{ ...branded(tr('Séance')), gestureEnabled: false }} />
        <Stack.Screen name="pick" options={{ ...branded(tr('Ajouter des exercices')), presentation: 'modal' }} />
        <Stack.Screen name="exercise/[id]" options={{ ...branded(tr('Exercice')) }} />
        <Stack.Screen name="workout/[id]" options={{ ...branded(tr('Séance terminée')) }} />
        <Stack.Screen name="history" options={{ ...branded(tr('Historique')) }} />
        <Stack.Screen name="rewards" options={{ ...branded(tr('Récompenses')) }} />
        <Stack.Screen name="routine/[id]" options={{ ...branded(tr('Mon programme')) }} />
        <Stack.Screen name="goal-new" options={{ ...branded(tr('Nouvel objectif')), presentation: 'modal' }} />
        <Stack.Screen name="goal/[id]" options={{ ...branded(tr('Mon chemin')) }} />
        <Stack.Screen name="check" options={{ ...branded(tr('Météo du corps')), presentation: 'modal' }} />
        <Stack.Screen name="comeback" options={{ ...branded(tr('Retour')) }} />
        <Stack.Screen name="firsts" options={{ ...branded(tr('Premières fois')) }} />
        <Stack.Screen name="plateau/[id]" options={{ ...branded(tr('Progression')) }} />
        <Stack.Screen name="pause" options={{ ...branded(tr('Pause')) }} />
        <Stack.Screen name="rest-day" options={{ ...branded(tr('Repos')) }} />
        <Stack.Screen name="supplements" options={{ ...branded(tr('Mes compléments')) }} />
        <Stack.Screen name="supplement/[id]" options={{ ...branded(tr('Complément')), presentation: 'modal' }} />
        <Stack.Screen name="evening" options={{ ...branded(tr('Ma soirée')) }} />
        <Stack.Screen name="morning" options={{ ...branded(tr('Mon matin')) }} />
        <Stack.Screen name="training" options={{ ...branded(tr('Mes jours')) }} />
        <Stack.Screen name="notifications" options={{ ...branded(tr('Notifications')) }} />
        <Stack.Screen name="photo-session/[id]" options={{ ...branded(tr('Photo de séance')) }} />
        <Stack.Screen name="premium" options={{ ...branded(tr('Premium')) }} />
        <Stack.Screen name="shop" options={{ ...branded(tr('Boutique')) }} />
        <Stack.Screen name="gym" options={{ ...branded(tr('Ma salle')) }} />
        <Stack.Screen name="circle" options={{ ...branded(tr('Mon cercle')) }} />
        <Stack.Screen name="health" options={{ ...branded(tr('Ma montre')) }} />
        <Stack.Screen name="profile" options={{ ...branded(tr('Profil')) }} />
        <Stack.Screen name="avatar" options={{ ...branded(tr('Mon avatar')) }} />
        <Stack.Screen name="zone/[id]" options={{ ...branded(tr('Zone')) }} />
        <Stack.Screen name="settings" options={{ ...branded(tr('Réglages')) }} />
        <Stack.Screen name="sign-in" options={{ ...branded(tr('Connexion')), presentation: 'modal' }} />
        <Stack.Screen name="terms" options={{ ...branded(tr('Conditions d’utilisation')), presentation: 'modal' }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="profile-edit" options={{ ...branded(tr('Mon profil public')), presentation: 'modal' }} />
        <Stack.Screen name="post-new" options={{ ...branded(tr('Publier')), presentation: 'modal' }} />
        <Stack.Screen name="post/[id]" options={{ ...branded(tr('Publication')) }} />
        <Stack.Screen name="likes/[id]" options={{ ...branded(tr('J’aime')) }} />
        <Stack.Screen name="user/[id]" options={{ ...branded(tr('Profil')) }} />
        <Stack.Screen name="invite" options={{ ...branded(tr('Inviter des amis')) }} />
        <Stack.Screen name="people" options={{ ...branded(tr('Trouver des amis')) }} />
      </Stack.Protected>
      {/* Fonctions mises de côté : voir `src/lib/features.ts`. */}
      <Stack.Protected guard={onboarded && open.seasons}>
        <Stack.Screen name="season/index" options={{ ...branded(tr('Ma saison')) }} />
        <Stack.Screen name="season/[id]" options={{ ...branded(tr('Le film')) }} />
      </Stack.Protected>
      <Stack.Protected guard={onboarded && open.analyses}>
        <Stack.Screen name="insights" options={{ ...branded(tr('Mes habitudes')) }} />
      </Stack.Protected>
      <Stack.Protected guard={onboarded && open.slim}>
        <Stack.Screen name="slim" options={{ ...branded(tr('Finesse')) }} />
      </Stack.Protected>
      <Stack.Protected guard={onboarded && open.meals}>
        <Stack.Screen name="protein" options={{ ...branded(tr('Repère protéines')) }} />
        <Stack.Screen name="meals" options={{ ...branded(tr('Mes repas')) }} />
        <Stack.Screen name="scan" options={{ ...branded(tr('Scanner un produit')), presentation: 'modal' }} />
      </Stack.Protected>
      <Stack.Protected guard={onboarded && open.photos}>
        <Stack.Screen name="photos/index" options={{ ...branded(tr('Mes photos')) }} />
        <Stack.Screen name="photos/new" options={{ ...branded(tr('Photo du mois')) }} />
        <Stack.Screen name="photos/compare" options={{ ...branded(tr('Avant et après')) }} />
      </Stack.Protected>
      <Stack.Protected guard={onboarded && open.bets}>
        <Stack.Screen name="bet" options={{ ...branded(tr('Mise sur toi')) }} />
      </Stack.Protected>
      <Stack.Protected guard={onboarded && open.together}>
        <Stack.Screen name="rope" options={{ ...branded(tr('Ma cordée')) }} />
        <Stack.Screen name="duel/new" options={{ ...branded(tr('Nouveau duel')), presentation: 'modal' }} />
        <Stack.Screen name="duel/[id]" options={{ ...branded(tr('Duel')) }} />
        <Stack.Screen name="live/new" options={{ ...branded(tr('S’entraîner à deux')), presentation: 'modal' }} />
        <Stack.Screen name="live/[id]" options={{ ...branded(tr('Séance à deux')) }} />
        <Stack.Screen name="relay/new" options={{ ...branded(tr('Nouveau relais')), presentation: 'modal' }} />
        <Stack.Screen name="relay/[id]" options={{ ...branded(tr('Le relais')) }} />
      </Stack.Protected>
      <Stack.Protected guard={onboarded && open.challenges}>
        <Stack.Screen name="challenge-new" options={{ ...branded(tr('Nouveau défi')), presentation: 'modal' }} />
        <Stack.Screen name="challenge/[id]" options={{ ...branded(tr('Défi')) }} />
      </Stack.Protected>
    </Stack>
  );
}
