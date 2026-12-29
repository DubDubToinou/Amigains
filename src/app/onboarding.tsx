import { useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tr } from '@/i18n';
import { WELCOME } from '@/lib/economy';
import type { Objective } from '@/lib/types';
import { addBonus, setWeeklyTarget, updateSettings } from '@/store/store';
import { AvatarEditor } from '@/ui/avatar-editor';
import { WeekBar } from '@/ui/barbell';
import { BrandBar } from '@/ui/brand';
import { celebrateCoins } from '@/ui/coin-burst';
import { Button, Page, Txt } from '@/ui/kit';
import { ObjectivePicker, TargetPicker } from '@/ui/pickers';
import { useColors } from '@/ui/theme';

export default function Onboarding() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const [avatar, setAvatar] = useState(false);
  const [objective, setObjective] = useState<Objective>('muscle');
  const [target, setTarget] = useState(3);
  const finish = () => updateSettings({ onboarded: true });

  if (avatar)
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: inset.top }}>
        <AvatarEditor
          onSaved={finish} later={finish}
          intro={(
            <View style={{ gap: 2 }}>
              <Txt v="title">{tr('Crée ton avatar')}</Txt>
              <Txt v="small" c="muted">{tr('{0} jetons offerts pour commencer. Si tu as déjà un compte, touche « Plus tard » : ton avatar reviendra à la connexion.', WELCOME.coins)}</Txt>
            </View>
          )}
        />
      </View>
    );

  return (
    <Page top>
      <BrandBar />
      <Txt v="hero">{tr('Quel est ton objectif ?')}</Txt>
      <Txt c="muted">{tr('Il règle les séries, les répétitions et le repos proposés. Tu pourras le changer.')}</Txt>
      <ObjectivePicker value={objective} onChange={setObjective} />
      <Txt v="title" style={{ marginTop: 12 }}>{tr('Combien de séances par semaine ?')}</Txt>
      <TargetPicker value={target} onChange={setTarget} />
      <WeekBar done={0} target={target} />
      <Txt c="muted">
        {tr('Chaque séance ajoute un disque. Une semaine chargée prolonge ton streak, et tes jours de repos ne le cassent pas.')}
      </Txt>
      {Platform.OS === 'web' ? null : (
        <Txt c="muted">
          {tr('Chaque matin à 8 h, je te demande ta météo du jour et je te donne ton objectif. Ton téléphone va te demander ton accord, et tout se règle ou se coupe dans les réglages.')}
        </Txt>
      )}
      <Button
        label={tr('Continuer')}
        onPress={() => {
          setWeeklyTarget(target);
          updateSettings({ objective });
          addBonus(WELCOME.id, WELCOME.coins);
          celebrateCoins(WELCOME.coins);
          setAvatar(true);
        }}
      />
      <Txt v="small" c="muted">
        {tr('Les séances sont proposées à titre indicatif. En cas de douleur ou de problème de santé, demande l\'avis d\'un médecin avant de t\'entraîner.')}
      </Txt>
    </Page>
  );
}
