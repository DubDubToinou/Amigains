import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect } from 'react';
import { AppState, Platform, Vibration } from 'react-native';

import { stopRest, useStore } from '@/store/store';

let player: AudioPlayer | null = null;

/** Charge le son pendant le repos, pour qu'il parte à l'heure. */
export function prepareRing() {
  if (player) return;
  try {
    player = createAudioPlayer(require('@/assets/sounds/fin_repos.wav'));
    // Le son se mélange à la musique et se tait quand le téléphone est en silencieux.
    void setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
  } catch (e) {
    console.warn('Son indisponible', e);
  }
}

/** Fin du repos, application ouverte : un son et deux vibrations franches. */
export function ring() {
  prepareRing();
  const p = player;
  if (p) void p.seekTo(0).then(() => p.play()).catch(() => {});
  // Sur iPhone la durée d'une vibration est fixe : seul l'écart entre les deux se règle.
  if (Platform.OS !== 'web') Vibration.vibrate(Platform.OS === 'ios' ? [0, 700] : [0, 400, 200, 400]);
}

/** Au-delà, l'application dormait et la notification a déjà prévenu. */
export const LATE_MS = 3000;

let leftAt = 0;
let backAt = 0;
AppState.addEventListener('change', (s) => {
  if (s === 'background') leftAt = Date.now();
  else if (leftAt > backAt) backAt = Date.now();
});

/** Vrai si l'application était en arrière-plan à cet instant : la notification a sonné, on ne recommence pas. */
export const wasAway = (at: number) => leftAt > 0 && leftAt <= at && (backAt < leftAt || at < backAt);

/** Termine le repos à l'heure, quel que soit l'écran affiché. À appeler une seule fois, à la racine. */
export function useRestEnd() {
  const endsAt = useStore((s) => s.active?.rest?.endsAt ?? null);
  useEffect(() => {
    if (!endsAt) return;
    prepareRing();
    const end = () => {
      // En arrière-plan on ne touche à rien : arrêter le repos annulerait la notification qui va sonner.
      if (AppState.currentState !== 'active' || Date.now() < endsAt) return;
      if (Date.now() - endsAt < LATE_MS && !wasAway(endsAt)) ring();
      stopRest();
    };
    const timer = setTimeout(end, Math.max(0, endsAt - Date.now()) + 20);
    const sub = AppState.addEventListener('change', end);
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, [endsAt]);
}
