import { router } from 'expo-router';

import { tr } from '@/i18n';
import { fetchPerson, hasDefaultName } from '@/lib/community';

import { useLoad } from './hooks';
import { Button, Card, Txt } from './kit';

/** Mon nom et mon nom d'utilisateur, avec de quoi les changer. `onlyDefault` : seulement tant que rien n'a été choisi. */
export function MyName({ me, onlyDefault }: { me: string; onlyDefault?: boolean }) {
  // Sans réseau, la carte reste cachée : le reste de l'écran fonctionne sans elle.
  const { data: p } = useLoad(() => fetchPerson(me), me);
  if (!p) return null;
  const unnamed = hasDefaultName(p);
  if (onlyDefault && !unnamed) return null;
  return (
    <Card>
      <Txt v="heading">{unnamed ? tr('Choisis ton nom d’utilisateur') : p.display_name}</Txt>
      <Txt c="muted">{unnamed ? tr('Pour l’instant, les autres te voient sous le nom @{0}.', p.username) : `@${p.username}`}</Txt>
      <Button
        kind={unnamed ? 'primary' : 'plain'} label={unnamed ? tr('Choisir mon nom') : tr('Modifier mon nom')}
        onPress={() => router.push('/profile-edit')}
      />
    </Card>
  );
}
