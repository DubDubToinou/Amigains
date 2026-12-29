import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Platform, Pressable, Share } from 'react-native';

import { tr } from '@/i18n';
import { deleteAccount, signOut, useAuth } from '@/lib/auth';
import { deleteMyPhotos, fetchBlocks, unblockAll } from '@/lib/community';
import { num, plural } from '@/lib/format';
import { dropAllPhotos } from '@/lib/photo-files';
import { BAR_CHOICES } from '@/lib/plates';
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
            title={tr('Amigains Premium')} subtitle={premium.access === 'premium' ? tr('Actif. Merci !') : premium.weekUntil ? tr('Ta semaine en jetons est en cours') : tr('Mon quotidien, programmes illimités, analyses')}
            left={<Icon name="star" color={c.gold} />} onPress={openPremium}
          />
        </Card>
      ) : null}
      <Card>
        <Txt v="heading">{tr('Séances par semaine')}</Txt>
        <TargetPicker value={s.weeklyTarget} onChange={setWeeklyTarget} />
        <WeekBar done={p.week.done} target={p.week.target} />
        <Txt v="small" c="muted">{tr('Le changement vaut dès cette semaine. Les semaines passées ne bougent pas.')}</Txt>
      </Card>
      <Card>
        <ListRow title={tr('Mes jours d’entraînement')} subtitle={tr('Jours, séances et heures habituelles')} onPress={() => router.push('/training')} />
      </Card>
      <Txt v="heading">{tr('Mon objectif')}</Txt>
      <ObjectivePicker value={s.objective} onChange={(objective) => updateSettings({ objective })} />
      <Card>
        <Txt v="heading">{tr('Poids de ma barre')}</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {BAR_CHOICES.map((n) => <Chip key={n} label={n ? `${num(n)} kg` : tr('Ne pas compter la barre')} on={s.barKg === n} onPress={() => updateSettings({ barKg: n })} />)}
        </Row>
        <Txt v="small" c="muted">
          {s.barKg
            ? tr('Note le poids total, barre comprise. L’app calcule les disques à charger de chaque côté.')
            : tr('Note seulement les disques, des deux côtés. Tes records et tes statistiques ne comptent pas la barre.')}
        </Txt>
        <Txt v="small" c="muted">{tr('Les séances déjà enregistrées gardent leurs poids.')}</Txt>
      </Card>
      {Platform.OS === 'web' ? null : (
        <Card>
          <ListRow title={tr('Notifications')} subtitle={tr('Bilan du matin, séances, soirée, semaine')} onPress={() => router.push('/notifications')} />
        </Card>
      )}
      {Platform.OS === 'web' ? null : (
        <Card>
          {rateUrl ? (
            <ListRow
              title={tr('Noter Amigains')} subtitle={tr('Ouvre la page de l’app dans le magasin')} left={<Disc icon="starOn" />}
              onPress={() => openReviewPage(rateUrl)
                // La personne est allée noter : on ne le lui propose plus.
                .then(() => updateSettings({ reviewPrompt: false }))
                .catch(() => notice(tr('Page introuvable'), tr('Le magasin d’applications ne s’ouvre pas sur cet appareil.')))}
            />
          ) : null}
          <Toggle
            icon="star" title={tr('Me proposer de noter l’app')} text={tr('Une fois par mois au plus. Coupe-le pour ne plus voir la demande.')}
            on={s.reviewPrompt} onChange={(reviewPrompt) => updateSettings({ reviewPrompt })}
          />
        </Card>
      )}
      <Card>
        <Txt v="heading">{tr('Mes données')}</Txt>
        <ListRow title={tr('Conditions d’utilisation')} subtitle={tr('Les règles de la communauté')} left={<Disc icon="flag" />} onPress={() => router.push('/terms')} />
        {PRIVACY_URL ? <ListRow title={tr('Politique de confidentialité')} subtitle={tr('Ce qui reste ici, ce qui part en ligne')} left={<Disc icon="shield" />} onPress={openPrivacy} /> : null}
        <Button
          kind="plain" label={tr('Exporter mes données')}
          onPress={() => {
            const { ready: _r, synced: _s, deleted: _d, ...data } = getState();
            void Share.share({ message: JSON.stringify(data) }).catch(() => notice(tr('Partage impossible'), tr('Cet appareil ne le permet pas.')));
          }}
        />
        <Button
          kind="danger" label={tr('Tout effacer sur ce téléphone')}
          onPress={async () => {
            const ok = await confirm(
              tr('Tout effacer ?'),
              session
                ? tr('Séances, objectifs, photos et réglages seront effacés de ce téléphone et ton compte sera déconnecté. Ce qui est sauvegardé sur ton compte reste en ligne : séances, programmes, objectifs et jetons.')
                : tr('Séances, objectifs, photos et réglages seront perdus définitivement.'),
              tr('Tout effacer'), 'danger',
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
          <Txt v="heading">{tr('Mon compte')}</Txt>
          <Button
            kind="plain" label={tr('Débloquer des personnes')}
            onPress={() =>
              attempt(async () => {
                const n = (await fetchBlocks()).length;
                if (!n) return notice(tr('Personne n’est bloqué'));
                if (await confirm(tr('Débloquer tout le monde ?'), tr('Tu as bloqué {0}.', plural(n, 'personne')), tr('Débloquer'))) await unblockAll(session.user.id);
              })
            }
          />
          <Button
            kind="plain" label={tr('Se déconnecter')}
            onPress={() => attempt(signOut)}
          />
          <Button
            kind="danger" busy={busy} label={tr('Supprimer mon compte')}
            onPress={async () => {
              const ok = await confirm(
                tr('Supprimer ton compte ?'),
                tr('Ton profil, tes publications, tes séances et ta sauvegarde en ligne seront supprimés définitivement. Ce qui est sur ce téléphone reste.{0}', premium.renews ? tr(' Ton abonnement Premium, lui, continue : arrête-le d’abord depuis la page Premium.') : ''),
                tr('Supprimer'), 'danger',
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
        {tr('Catalogue d’exercices : exercises-dataset, © 2026 Hasan Emir Yıldırım, licence MIT. Noms français : Amigains.')}
      </Txt>
      <Pressable accessibilityRole="link" onPress={() => WebBrowser.openBrowserAsync('https://repdb.co')}>
        <Txt v="small" c="accent">{tr('Exercise data by RepDB (repdb.co)')}</Txt>
      </Pressable>
    </Page>
  );
}
