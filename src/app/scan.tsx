import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, View } from 'react-native';

import { fetchProduct } from '@/lib/food';
import { notice } from '@/ui/dialogs';
import { Button, Empty, Field, Loading, Page, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';

export default dailyScreen(Scan);

function Scan() {
  const [permission, ask] = useCameraPermissions();
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState('');
  const lock = useRef(false);

  const look = async (value: string) => {
    if (lock.current) return;
    lock.current = true; // La caméra signale le même code plusieurs fois par seconde.
    setBusy(true);
    try {
      const p = await fetchProduct(value);
      if (p)
        return router.dismissTo({
          pathname: '/meals',
          params: { name: p.name, protein: String(p.protein), kcal: p.kcal === null ? '' : String(p.kcal), portion: String(p.portion) },
        });
      notice('Produit introuvable', 'Il n’est pas dans Open Food Facts, ou ses protéines n’y sont pas. Note-le à la main.');
    } catch {
      notice('Recherche impossible', 'Vérifie ta connexion puis réessaie.');
    }
    setBusy(false);
    setTimeout(() => { lock.current = false; }, 1500);
  };

  return (
    <Page>
      {!permission ? <Loading /> : permission.granted ? (
        <View style={{ height: 340, borderRadius: 14, overflow: 'hidden' }}>
          <CameraView
            style={{ flex: 1 }} facing="back" barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] }}
            onBarcodeScanned={busy ? undefined : (r) => void look(r.data)}
          />
        </View>
      ) : (
        <Empty
          title="La caméra sert à lire le code-barres" text="Aucune image n’est gardée."
          action={<Button label={permission.canAskAgain ? 'Autoriser la caméra' : 'Ouvrir les réglages'} onPress={() => (permission.canAskAgain ? ask() : Linking.openSettings())} />}
        />
      )}
      {busy ? <Loading /> : <Txt c="muted" style={{ textAlign: 'center' }}>Vise le code-barres du produit.</Txt>}
      <Field label="Ou tape le code" keyboardType="number-pad" placeholder="13 chiffres sous les barres" value={code} onChangeText={setCode} maxLength={14} />
      <Button kind="plain" label="Chercher ce code" busy={busy} disabled={code.length < 8} onPress={() => look(code)} />
    </Page>
  );
}
