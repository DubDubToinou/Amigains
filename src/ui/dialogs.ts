import { Alert } from 'react-native';

import { tr } from '@/i18n';

export function notice(title: string, message?: string) {
  Alert.alert(title, message);
}

export function confirm(title: string, message: string, action: string): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: tr('Annuler'), style: 'cancel', onPress: () => resolve(false) },
        { text: action, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}
