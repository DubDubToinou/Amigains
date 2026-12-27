import { router } from 'expo-router';
import { useState } from 'react';

import { tr } from '@/i18n';
import { cleanUsername, fetchProfile, hasDefaultName, updateProfile, type Profile } from '@/lib/community';
import { notice } from '@/ui/dialogs';
import { useLoad } from '@/ui/hooks';
import { Button, Empty, Field, Loading, Page } from '@/ui/kit';
import { attempt, WithAccount } from '@/ui/social';

export default function ProfileEdit() {
  return <Page><WithAccount>{(me) => <Editor me={me} />}</WithAccount></Page>;
}

function Editor({ me }: { me: string }) {
  const { data, error } = useLoad(() => fetchProfile(me, me), me);
  if (!data) return error ? <Empty title={tr('Chargement impossible')} text={error} /> : <Loading />;
  return <Form me={me} initial={data.profile} />;
}

function Form({ me, initial }: { me: string; initial: Profile }) {
  // Le nom donné d'office laisse place à un champ vide ; il reste en vigueur si rien n'est saisi.
  const [p, setP] = useState(() => (hasDefaultName(initial) ? { ...initial, username: '' } : initial));
  const username = cleanUsername(p.username) || initial.username;
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const instagram = p.instagram?.trim().replace(/^@/, '') || null;
    if (!/^[a-z0-9_]{3,24}$/.test(username))
      return notice(tr('Nom d’utilisateur non valide'), tr('Utilise 3 à 24 lettres sans accent, chiffres ou tirets bas.'));
    if (!p.display_name.trim()) return notice(tr('Nom manquant'), tr('Indique le nom à afficher.'));
    if (instagram && !/^[A-Za-z0-9_.]{1,30}$/.test(instagram))
      return notice(tr('Compte Instagram non valide'), tr('Indique seulement ton nom d’utilisateur, sans le lien.'));
    setBusy(true);
    if (await attempt(() => updateProfile(me, { username, display_name: p.display_name.trim(), bio: p.bio.trim(), instagram })))
      router.back();
    setBusy(false);
  };
  return (
    <>
      <Field label={tr('Nom affiché')} value={p.display_name} onChangeText={(display_name) => setP({ ...p, display_name })} maxLength={40} />
      <Field label={tr('Nom d’utilisateur')} value={p.username} onChangeText={(username) => setP({ ...p, username })} autoCapitalize="none"
        autoCorrect={false} maxLength={24} placeholder="zoe_martin" hint={tr('Tes amis te voient et te retrouvent avec @{0}.', username)} />
      <Field label={tr('Présentation')} value={p.bio} onChangeText={(bio) => setP({ ...p, bio })} multiline maxLength={200} />
      <Field label={tr('Compte Instagram (facultatif)')} value={p.instagram ?? ''} onChangeText={(instagram) => setP({ ...p, instagram })}
        autoCapitalize="none" autoCorrect={false} maxLength={31} placeholder="nom.utilisateur" />
      <Button label={tr('Enregistrer')} busy={busy} onPress={save} />
    </>
  );
}
