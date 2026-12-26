import { Gabarito_400Regular } from '@expo-google-fonts/gabarito/400Regular';
import { Gabarito_600SemiBold } from '@expo-google-fonts/gabarito/600SemiBold';
import { Gabarito_700Bold } from '@expo-google-fonts/gabarito/700Bold';
import { Gabarito_800ExtraBold } from '@expo-google-fonts/gabarito/800ExtraBold';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { onAuth } from '@/lib/auth';
import { syncReminder } from '@/lib/notify';
import { syncWorkouts } from '@/lib/sync';
import { loadStore, useStore } from '@/store/store';
import { FONT, useColors } from '@/ui/theme';

SplashScreen.preventAutoHideAsync();

const sync = () => void syncWorkouts().catch(() => {}); // Hors ligne : on réessaiera plus tard.

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const c = useColors();
  const [fonts, fontError] = useFonts({ Gabarito_400Regular, Gabarito_600SemiBold, Gabarito_700Bold, Gabarito_800ExtraBold });
  const ready = useStore((s) => s.ready);
  const onboarded = useStore((s) => s.settings.onboarded);
  const workouts = useStore((s) => s.workouts);
  const reminders = useStore((s) => s.settings.reminders);
  const shown = ready && (fonts || !!fontError);

  useEffect(() => {
    void loadStore();
    return onAuth(sync);
  }, []);

  useEffect(() => {
    if (shown) SplashScreen.hide();
  }, [shown]);

  // Après chaque séance ajoutée ou supprimée : sauvegarde sur le compte et rappel reprogrammé.
  useEffect(() => {
    if (!ready) return;
    sync();
    if (!reminders) return syncReminder(null, '');
    const from = new Date(workouts[0]?.startedAt ?? Date.now());
    const at = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 2, 18);
    syncReminder(at.getTime(), 'Une séance de plus et ta barre de la semaine se charge.');
  }, [ready, reminders, workouts]);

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
          <Stack.Screen name="profile" options={{ title: 'Profil' }} />
          <Stack.Screen name="zone/[id]" options={{ title: 'Zone' }} />
          <Stack.Screen name="settings" options={{ title: 'Réglages' }} />
          <Stack.Screen name="sign-in" options={{ title: 'Connexion', presentation: 'modal' }} />
          <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
          <Stack.Screen name="profile-edit" options={{ title: 'Mon profil public', presentation: 'modal' }} />
          <Stack.Screen name="post-new" options={{ title: 'Publier', presentation: 'modal' }} />
          <Stack.Screen name="post/[id]" options={{ title: 'Publication' }} />
          <Stack.Screen name="user/[id]" options={{ title: 'Profil' }} />
          <Stack.Screen name="people" options={{ title: 'Trouver des amis' }} />
          <Stack.Screen name="challenge-new" options={{ title: 'Nouveau défi', presentation: 'modal' }} />
          <Stack.Screen name="challenge/[id]" options={{ title: 'Défi' }} />
        </Stack.Protected>
      </Stack>
    </ThemeProvider>
  );
}
