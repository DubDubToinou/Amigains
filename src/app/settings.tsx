import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Platform, Pressable, Share } from 'react-native';

import { deleteAccount, signOut, useAuth } from '@/lib/auth';
import { deleteMyPhotos, fetchBlocks, unblockAll } from '@/lib/community';
import { num, plural } from '@/lib/format';
import { dropAllPhotos } from '@/lib/photo-files';
import { usePremium } from '@/lib/premium';
import { openReviewPage, reviewUrl } from '@/lib/review';
import { eraseAll, getState, forgetAccount, setWeeklyTarget, updateSettings, useStore } from '@/store/store';
import { WeekBar } from '@/ui/barbell';
import { Disc, Toggle } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { useProgress } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, ListRow, Page, Row, Txt } from '@/ui/kit';
import { ObjectivePicker, TargetPicker } from '@/ui/pickers';
import { attempt } from '@/ui/social';
import { openPremium } from '@/ui/premium';
import { openPrivacy, PRIVACY_URL } from '@/ui/privacy';
import { useColors } from '@/ui/theme';

export default function Settings() {
  const c = useColors();
  const s = useStore((x) => x.settings);
  const p = useProgress();
  const { session } = useAuth();
  const premium = usePremium();
  const rateUrl = reviewUrl();
  const [busy, setBusy] = useState(false);

  return (
    <Page>
      {premium.onSale ? (
        <Card style={{ paddingVertical: 8 }}>
          <ListRow
            title="Amigains Premium" subtitle={premium.access === 'premium' ? 'Actif. Merci !' : premium.weekUntil ? 'Ta semaine en jetons est en cours' : 'Mon quotidien, programmes illimités, analyses'}
            left={<Icon name="star" color={c.gold} />} onPress={openPremium}
          />
        </Card>
      ) : null}
      <Card>
        <Txt v="heading">Séances par semaine</Txt>
        <TargetPicker value={s.weeklyTarget} onChange={setWeeklyTarget} />
        <WeekBar done={p.week.done} target={p.week.target} />
        <Txt v="small" c="muted">Le changement vaut dès cette semaine. Les semaines passées ne bougent pas.</Txt>
      </Card>
      <Card>
        <ListRow title="Mes jours d’entraînement" subtitle="Jours, séances et heures habituelles" onPress={() => router.push('/training')} />
      </Card>
      <Txt v="heading">Mon objectif</Txt>
      <ObjectivePicker value={s.objective} onChange={(objective) => updateSettings({ objective })} />
      <Card>
        <Txt v="heading">Poids de ma barre</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {[20, 15, 10, 7].map((n) => <Chip key={n} label={`${num(n)} kg`} on={s.barKg === n} onPress={() => updateSettings({ barKg: n })} />)}
        </Row>
        <Txt v="small" c="muted">Sert à calculer les disques à charger de chaque côté.</Txt>
      </Card>
      {Platform.OS === 'web' ? null : (
        <Card>
          <ListRow title="Notifications" subtitle="Bilan du matin, séances, soirée, semaine" onPress={() => router.push('/notifications')} />
        </Card>
      )}
      {Platform.OS === 'web' ? null : (
        <Card>
          {rateUrl ? (
            <ListRow
              title="Noter Amigains" subtitle="Ouvre la page de l’app dans le magasin" left={<Disc icon="starOn" />}
              onPress={() => openReviewPage(rateUrl)
                // La personne est allée noter : on ne le lui propose plus.
                .then(() => updateSettings({ reviewPrompt: false }))
                .catch(() => notice('Page introuvable', 'Le magasin d’applications ne s’ouvre pas sur cet appareil.'))}
            />
          ) : null}
          <Toggle
            icon="star" title="Me proposer de noter l’app" text="Une fois par mois au plus. Coupe-le pour ne plus voir la demande."
            on={s.reviewPrompt} onChange={(reviewPrompt) => updateSettings({ reviewPrompt })}
          />
        </Card>
      )}
      <Card>
        <Txt v="heading">Mes données</Txt>
        {PRIVACY_URL ? <ListRow title="Politique de confidentialité" subtitle="Ce qui reste ici, ce qui part en ligne" left={<Disc icon="shield" />} onPress={openPrivacy} /> : null}
        <Button
          kind="plain" label="Exporter mes données"
          onPress={() => {
            const { ready: _r, synced: _s, deleted: _d, ...data } = getState();
            void Share.share({ message: JSON.stringify(data) }).catch(() => notice('Partage impossible', 'Cet appareil ne le permet pas.'));
          }}
        />
        <Button
          kind="danger" label="Tout effacer sur ce téléphone"
          onPress={async () => {
            const ok = await confirm(
              'Tout effacer ?',
              session
                ? 'Séances, objectifs, photos et réglages seront effacés de ce téléphone et ton compte sera déconnecté. Les séances sauvegardées sur ton compte restent en ligne.'
                : 'Séances, objectifs, photos et réglages seront perdus définitivement.',
              'Tout effacer',
            );
            if (!ok) return;
            if (session) await signOut();
            dropAllPhotos();
            await eraseAll();
          }}
        />
      </Card>
      {session ? (
        <Card>
          <Txt v="heading">Mon compte</Txt>
          <Button
            kind="plain" label="Débloquer des personnes"
            onPress={() =>
              attempt(async () => {
                const n = (await fetchBlocks()).length;
                if (!n) return notice('Personne n’est bloqué');
                if (await confirm('Débloquer tout le monde ?', `Tu as bloqué ${plural(n, 'personne')}.`, 'Débloquer')) await unblockAll(session.user.id);
              })
            }
          />
          <Button
            kind="plain" label="Se déconnecter"
            onPress={() => attempt(signOut)}
          />
          <Button
            kind="danger" busy={busy} label="Supprimer mon compte"
            onPress={async () => {
              const ok = await confirm(
                'Supprimer ton compte ?',
                `Ton profil, tes publications et tes séances en ligne seront supprimés définitivement. Celles de ce téléphone restent.${premium.renews ? ' Ton abonnement Premium, lui, continue : arrête-le d’abord depuis la page Premium.' : ''}`,
                'Supprimer',
              );
              if (!ok) return;
              setBusy(true);
              if (await attempt(async () => { await deleteMyPhotos(session.user.id); await deleteAccount(); })) {
                forgetAccount();
                router.dismissTo('/');
              }
              setBusy(false);
            }}
          />
        </Card>
      ) : null}
      <Txt v="small" c="muted">
        Catalogue d’exercices : exercises-dataset, © 2026 Hasan Emir Yıldırım, licence MIT. Noms français : Amigains.
      </Txt>
      <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync('https://repdb.co')}>
        <Txt v="small" c="accent">Exercise data by RepDB (repdb.co)</Txt>
      </Pressable>
    </Page>
  );
}
