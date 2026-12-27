import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';

import { acceptInvite, CODE_LENGTH, cleanCode, fetchInvite, inviteMessage, showCode } from '@/lib/invite';
import { confirm, notice } from '@/ui/dialogs';
import { useLoad } from '@/ui/hooks';
import { Button, Card, Field, Loading, Page, Txt } from '@/ui/kit';
import { attempt, WithAccount } from '@/ui/social';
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
      await Share.share({ message: inviteMessage(code) });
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
      <Txt v="small" c="muted">
        Toute personne qui entre ce code devient ton ami : elle voit ton classement et tes publications entre amis.
        Donne-le seulement à des gens que tu connais.
      </Txt>
      <Button kind="plain" label="Changer de code" onPress={renew} />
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
