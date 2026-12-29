import { useEffect, useState, useSyncExternalStore } from 'react';
import { Animated, Keyboard, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';

import { answerDialog, currentDialog, watchDialogs, type Dialog } from './dialogs';
import { Button, Txt } from './kit';
import { useColors } from './theme';

/** Fenêtres de message et de confirmation, posées une seule fois au-dessus de tous les écrans. */
export function DialogHost() {
  const dialog = useSyncExternalStore(watchDialogs, currentDialog, currentDialog);
  if (!dialog) return null;
  const close = () => answerDialog(dialog.id, false);
  const box = <Box key={dialog.id} dialog={dialog} onClose={close} />;
  // Sur iPhone, un `Modal` ne s'ouvre pas par-dessus un écran déjà présenté en `modal`.
  if (Platform.OS === 'ios') return <FullWindowOverlay>{box}</FullWindowOverlay>;
  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
      {box}
    </Modal>
  );
}

function Box({ dialog, onClose }: { dialog: Dialog; onClose: () => void }) {
  const c = useColors();
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Keyboard.dismiss();
    Animated.timing(shown, { toValue: 1, duration: 140, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [shown]);
  return (
    <Animated.View style={[s.screen, { opacity: shown }]}>
      <Pressable accessible={false} tabIndex={-1} aria-hidden onPress={onClose} style={[StyleSheet.absoluteFill, s.shade]} />
      <View
        role="alertdialog" aria-modal aria-label={dialog.title} accessibilityViewIsModal onAccessibilityEscape={onClose}
        style={[s.box, { backgroundColor: c.surface, borderColor: c.line }]}>
        <ScrollView style={s.scroll} contentContainerStyle={{ gap: 8 }} alwaysBounceVertical={false}>
          <Txt v="heading">{dialog.title}</Txt>
          {dialog.message ? <Txt c="muted">{dialog.message}</Txt> : null}
        </ScrollView>
        <View style={s.actions}>
          {dialog.cancel ? <Button kind="plain" label={dialog.cancel} onPress={onClose} style={s.action} /> : null}
          <Button kind={dialog.tone} label={dialog.action} onPress={() => answerDialog(dialog.id, true)} style={s.action} />
        </View>
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  shade: { backgroundColor: 'rgba(6,20,14,0.72)' },
  box: { width: '100%', maxWidth: 380, maxHeight: '85%', borderRadius: 14, borderWidth: 1, padding: 20, gap: 20 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  // Si les deux boutons ne tiennent pas côte à côte, l'action passe au-dessus d'« Annuler ».
  actions: { flexDirection: 'row', flexWrap: 'wrap-reverse', gap: 10 },
  action: { flexGrow: 1, minWidth: '45%' },
});
