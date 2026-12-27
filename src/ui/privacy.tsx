import * as WebBrowser from 'expo-web-browser';
import { Pressable } from 'react-native';

import { tr } from '@/i18n';

import { Txt } from './kit';

/** Page publique de la politique de confidentialité. Absente tant qu'elle n'est pas en ligne. */
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL || undefined;

export const openPrivacy = () => { if (PRIVACY_URL) void WebBrowser.openBrowserAsync(PRIVACY_URL); };

export const PrivacyLink = () => (PRIVACY_URL ? (
  <Pressable accessibilityRole="link" hitSlop={12} onPress={openPrivacy}>
    <Txt v="small" c="accent">{tr('Lire la politique de confidentialité')}</Txt>
  </Pressable>
) : null);
