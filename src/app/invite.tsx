import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';

import { tr } from '@/i18n';
import { INVITE_COINS } from '@/lib/economy';
import { acceptInvite, claimInvites, CODE_LENGTH, cleanCode, fetchInvite, inviteBonus, inviteMessage, showCode } from '@/lib/invite';
import { markInvited } from '@/store/store';
import { confirm, notice } from '@/ui/dialogs';
import { useLoad } from '@/ui/hooks';
import { Button, Card, Field, ListRow, Loading, Page, Txt } from '@/ui/kit';
import { Coins } from '@/ui/game';
import { attempt, Avatar, WithAccount } from '@/ui/social';
import { Failed } from '@/ui/together';

/** S'ouvre aussi par `amigains://invite?code=ABCDEFGH`, avec le code déjà rempli. */
export default function Invite() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  return (
    <Page>
      <WithAccount>
        {(me) => (
          <>
            <MyCode me={me} />
            <Invitations me={me} />
            <FriendCode key={code} initial={cleanCode(code ?? '')} />
            <Button kind="plain" icon="search" label={tr('Chercher un ami déjà inscrit')} onPress={() => router.push('/people')} />
          </>
        )}
      </WithAccount>
    </Page>
  );
}

function MyCode({ me }: { me: string }) {
  const { data: code, setData, error, reload } = useLoad(() => fetchInvite(), me);
  if (!code) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  const share = async () => {
    try {
      const result = await Share.share({ message: inviteMessage(code) });
      if (result?.action !== Share.dismissedAction) markInvited(); // Le navigateur ne renvoie rien.
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // Sur le web, fermer le menu de partage lève une erreur.
      notice(tr('Partage impossible'), tr('Donne ton code à la main : {0}', showCode(code)));
    }
  };
  const renew = async () => {
    if (await confirm(tr('Changer de code ?'), tr('L’ancien ne marchera plus. Tes amis actuels restent tes amis.'), tr('Changer')))
      await attempt(async () => setData(await fetchInvite(true)));
  };
  return (
    <Card>
      <Txt v="heading">{tr('Ton code d’invitation')}</Txt>
      <Txt v="hero" selectable style={{ textAlign: 'center', letterSpacing: 2 }}>{showCode(code)}</Txt>
      <Button icon="share" label={tr('Inviter des amis')} onPress={share} />
      <Txt>
        {tr('Un nouvel inscrit entre ton code et termine sa première séance : tu gagnes {0} jetons, et ton ami {1}. Jusqu’à {2} amis.', INVITE_COINS.host, INVITE_COINS.guest, INVITE_COINS.max)}
      </Txt>
      <Txt v="small" c="muted">
        {tr('Toute personne qui entre ce code devient ton ami : elle voit ton classement et tes publications entre amis. Donne-le seulement à des gens que tu connais.')}
      </Txt>
      <Button kind="plain" label={tr('Changer de code')} onPress={renew} />
    </Card>
  );
}

function Invitations({ me }: { me: string }) {
  const { data } = useLoad(claimInvites, me);
  if (!data?.length) return null; // Hors ligne, le code et la saisie restent utilisables.
  return (
    <Card>
      <Txt v="heading">{tr('Tes invitations')}</Txt>
      {data.map((x) => (
        <ListRow
          key={x.id} title={x.display_name} left={<Avatar person={x} size={38} />}
          subtitle={x.earned ? (x.invited_me ? tr('T’a invité') : tr('A rejoint Amigains')) : x.invited_me ? tr('T’a invité : jetons à ta première séance') : tr('Jetons à sa première séance')}
          right={x.earned ? <Coins n={inviteBonus(x).coins} /> : undefined}
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: x.id } })}
        />
      ))}
    </Card>
  );
}

function FriendCode({ initial }: { initial: string }) {
  const [code, setCode] = useState(initial);
  const [busy, setBusy] = useState(false);
  const ready = code.length === CODE_LENGTH;
  const accept = async () => {
    if (!ready || busy) return;
    setBusy(true);
    await attempt(async () => {
      const host = await acceptInvite(code);
      setCode('');
      notice(tr('Vous êtes amis'), tr('{0} apparaît maintenant dans ton classement.', host.display_name));
      router.push({ pathname: '/user/[id]', params: { id: host.id } });
    });
    setBusy(false);
  };
  return (
    <Card>
      <Txt v="heading">{tr('On t’a invité ?')}</Txt>
      <Field
        label={tr('Code de ton ami')} placeholder="ABCD-EFGH" value={showCode(code)} onChangeText={(t) => setCode(cleanCode(t))}
        autoCapitalize="characters" autoCorrect={false} autoComplete="off" returnKeyType="done" onSubmitEditing={accept}
        hint={tr('Vous devenez amis tout de suite, dans les deux sens.')}
      />
      <Button kind="plain" label={tr('Devenir amis')} busy={busy} disabled={!ready} onPress={accept} />
    </Card>
  );
}
