import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';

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
            <Button kind="plain" icon="search" label="Chercher un ami déjà inscrit" onPress={() => router.push('/people')} />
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
      notice('Partage impossible', `Donne ton code à la main : ${showCode(code)}`);
    }
  };
  const renew = async () => {
    if (await confirm('Changer de code ?', 'L’ancien ne marchera plus. Tes amis actuels restent tes amis.', 'Changer'))
      await attempt(async () => setData(await fetchInvite(true)));
  };
  return (
    <Card>
      <Txt v="heading">Ton code d’invitation</Txt>
      <Txt v="hero" selectable style={{ textAlign: 'center', letterSpacing: 2 }}>{showCode(code)}</Txt>
      <Button icon="share" label="Inviter des amis" onPress={share} />
      <Txt>
        Un nouvel inscrit entre ton code et termine sa première séance : tu gagnes {INVITE_COINS.host} jetons, et ton ami {INVITE_COINS.guest}.
        Jusqu’à {INVITE_COINS.max} amis.
      </Txt>
      <Txt v="small" c="muted">
        Toute personne qui entre ce code devient ton ami : elle voit ton classement et tes publications entre amis.
        Donne-le seulement à des gens que tu connais.
      </Txt>
      <Button kind="plain" label="Changer de code" onPress={renew} />
    </Card>
  );
}

function Invitations({ me }: { me: string }) {
  const { data } = useLoad(claimInvites, me);
  if (!data?.length) return null; // Hors ligne, le code et la saisie restent utilisables.
  return (
    <Card>
      <Txt v="heading">Tes invitations</Txt>
      {data.map((x) => (
        <ListRow
          key={x.id} title={x.display_name} left={<Avatar person={x} size={38} />}
          subtitle={x.earned ? (x.invited_me ? 'T’a invité' : 'A rejoint Amigains') : x.invited_me ? 'T’a invité : jetons à ta première séance' : 'Jetons à sa première séance'}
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
      notice('Vous êtes amis', `${host.display_name} apparaît maintenant dans ton classement.`);
      router.push({ pathname: '/user/[id]', params: { id: host.id } });
    });
    setBusy(false);
  };
  return (
    <Card>
      <Txt v="heading">On t’a invité ?</Txt>
      <Field
        label="Code de ton ami" placeholder="ABCD-EFGH" value={showCode(code)} onChangeText={(t) => setCode(cleanCode(t))}
        autoCapitalize="characters" autoCorrect={false} autoComplete="off" returnKeyType="done" onSubmitEditing={accept}
        hint="Vous devenez amis tout de suite, dans les deux sens."
      />
      <Button kind="plain" label="Devenir amis" busy={busy} disabled={!ready} onPress={accept} />
    </Card>
  );
}
