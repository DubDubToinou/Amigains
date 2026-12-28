import { useState } from 'react';
import { Platform } from 'react-native';

import { tr } from '@/i18n';
import type { Objective } from '@/lib/types';
import { setWeeklyTarget, updateSettings } from '@/store/store';
import { WeekBar } from '@/ui/barbell';
import { BrandBar } from '@/ui/brand';
import { Button, Page, Txt } from '@/ui/kit';
import { ObjectivePicker, TargetPicker } from '@/ui/pickers';

export default function Onboarding() {
  const [objective, setObjective] = useState<Objective>('muscle');
  const [target, setTarget] = useState(3);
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
        label={tr('Commencer')}
        onPress={() => {
          setWeeklyTarget(target);
          updateSettings({ objective, onboarded: true });
        }}
      />
      <Txt v="small" c="muted">
        {tr('Les séances sont proposées à titre indicatif. En cas de douleur ou de problème de santé, demande l\'avis d\'un médecin avant de t\'entraîner.')}
      </Txt>
    </Page>
  );
}
