import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, Switch } from 'react-native';

import { tr } from '@/i18n';
import { askPermission, isAllowed, openPhoneSettings } from '@/lib/notify';
import { usePremium } from '@/lib/premium';
import { supabase } from '@/lib/supabase';
import type { Settings } from '@/lib/types';
import { updateSettings, useStore } from '@/store/store';
import { Disc, Info } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import type { IconName } from '@/ui/icons';
import { Button, Card, Chip, Empty, ListRow, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

const TIMES = [[6, 30], [7, 0], [7, 30], [8, 0], [9, 0], [10, 0]].map(([hour, minute]) => ({ hour, minute }));
const label = (t: { hour: number; minute: number }) => `${t.hour} h${t.minute ? ` ${t.minute}` : ''}`;

export default function NotificationsScreen() {
  const { locked } = usePremium();
  const s = useStore((x) => x.settings);
  const supplements = useStore((x) => x.supplements.length);
  const scheduled = useStore((x) => x.schedule.length > 0);
  const [allowed, setAllowed] = useState(true);
  const check = useCallback(() => void isAllowed().then(setAllowed).catch(() => {}), []);
  useFocusEffect(check);
  useEffect(() => {
    // Retour des réglages du téléphone.
    const sub = AppState.addEventListener('change', (x) => { if (x === 'active') check(); });
    return () => sub.remove();
  }, [check]);

  if (Platform.OS === 'web')
    return <Page><Empty title={tr('Sur ton téléphone')} text={tr('Les notifications marchent dans l’application iOS et Android, pas dans le navigateur.')} /></Page>;

  const any = !!s.morning || s.reminders || s.eveningReminder || s.weeklyReview || s.inviteReminder;
  const turn = async (on: boolean, patch: Partial<Settings>) => {
    if (on && !(await askPermission())) {
      setAllowed(false);
      if (await confirm(tr('Notifications désactivées'), tr('Autorise-les pour Amigains dans les réglages du téléphone.'), tr('Ouvrir les réglages'))) openPhoneSettings();
      return;
    }
    if (on) setAllowed(true);
    updateSettings(patch);
  };

  return (
    <Page>
      <Txt v="title">{tr('Notifications')}</Txt>
      <Txt c="muted">{tr('Tu choisis ce que tu reçois. Coupe ce qui ne te sert pas.')}</Txt>
      {any && !allowed ? (
        <Info icon="lock" color="danger" title={tr('Bloquées par ton téléphone')} text={tr('Autorise les notifications pour Amigains, sinon rien n’arrivera.')}>
          <Button kind="plain" label={tr('Ouvrir les réglages')} onPress={openPhoneSettings} />
        </Info>
      ) : null}
      <Card>
        <Toggle
          icon="bulb" title={tr('Bilan du matin')} text={tr('Où tu en es, tes habitudes et l’objectif du jour')} on={!!s.morning}
          onChange={(on) => turn(on, { morning: on ? { hour: 8, minute: 0 } : null })}
        />
        {s.morning ? (
          <Row style={{ flexWrap: 'wrap' }}>
            {TIMES.map((t) => (
              <Chip
                key={label(t)} label={label(t)} on={s.morning?.hour === t.hour && s.morning.minute === t.minute}
                onPress={() => updateSettings({ morning: t })}
              />
            ))}
          </Row>
        ) : null}
        {locked ? null : <Button kind="plain" label={tr('Voir le bilan d’aujourd’hui')} onPress={() => router.push('/morning')} />}
      </Card>
      <Card>
        <Toggle icon="flame" title={tr('Rappel de séance')} text={scheduled ? tr('Une heure avant chaque séance prévue') : tr('Après deux jours sans séance, à 18\u00a0h')} on={s.reminders} onChange={(on) => turn(on, { reminders: on })} />
        <ListRow
          title={tr('Mes jours d’entraînement')} subtitle={scheduled ? tr('Jours, séances et heures') : tr('Choisis-les pour être prévenu 1\u00a0h avant')} left={<Disc icon="timer" />}
          onPress={() => router.push('/training')}
        />
        {locked ? null : <Toggle icon="moon" title={tr('Ma soirée')} text={tr('Sept minutes de récupération, à 21\u00a0h\u00a030')} on={s.eveningReminder} onChange={(on) => turn(on, { eveningReminder: on })} />}
        <Toggle icon="calendar" title={tr('Bilan de la semaine')} text={tr('Le dimanche à 19\u00a0h')} on={s.weeklyReview} onChange={(on) => turn(on, { weeklyReview: on })} />
        {supabase ? <Toggle icon="invite" title={tr('Inviter un ami')} text={tr('Une idée par mois, si tu as un compte')} on={s.inviteReminder} onChange={(on) => turn(on, { inviteReminder: on })} /> : null}
        {locked ? null : <ListRow
          title={tr('Compléments')} subtitle={supplements ? tr('Chacun a son heure') : tr('Ajoute-en un pour recevoir ses rappels')} left={<Disc icon="pill" />}
          onPress={() => router.push('/supplements')}
        />}
      </Card>
      <Info
        icon="shield" title={tr('Sans insister')}
        text={tr('Pendant une pause, les rappels de séance et les bilans s’arrêtent. Si tu n’ouvres plus l’app, ils s’arrêtent aussi au bout de quelques jours. Ton poids, ton sommeil et ta forme n’apparaissent jamais dans une notification.')}
      />
    </Page>
  );
}

function Toggle({ icon, title, text, on, onChange }: { icon: IconName; title: string; text: string; on: boolean; onChange: (on: boolean) => void }) {
  const c = useColors();
  return (
    <ListRow
      title={title} subtitle={text} left={<Disc icon={icon} />}
      right={<Switch accessibilityLabel={title} value={on} onValueChange={onChange} trackColor={{ true: c.accent }} />}
    />
  );
}
