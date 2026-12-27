import { router } from 'expo-router';
import { useState } from 'react';

import { tr } from '@/i18n';
import { searchPeople, type Person } from '@/lib/community';
import { Avatar, attempt, WithAccount } from '@/ui/social';
import { Button, Card, Field, ListRow, Page, Txt } from '@/ui/kit';

export default function People() {
  const [text, setText] = useState('');
  const [found, setFound] = useState<Person[] | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <WithAccount>
        {(me) => {
          const search = async () => {
            setBusy(true);
            await attempt(async () => setFound(await searchPeople(text, me)));
            setBusy(false);
          };
          return (
            <>
              <Field
                label={tr('Nom ou identifiant')} placeholder="@camille" value={text} onChangeText={setText} autoCapitalize="none"
                autoCorrect={false} returnKeyType="search" onSubmitEditing={search}
                hint={tr('Vous devenez amis quand vous êtes abonnés l’un à l’autre.')}
              />
              <Button label={tr('Rechercher')} busy={busy} disabled={text.trim().length < 2} onPress={search} />
              {found?.length ? (
                <Card>
                  {found.map((p) => (
                    <ListRow
                      key={p.id} left={<Avatar person={p} />} title={p.display_name} subtitle={`@${p.username}`}
                      onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
                    />
                  ))}
                </Card>
              ) : found ? <Txt c="muted">{tr('Personne ne correspond à cette recherche.')}</Txt> : null}
            </>
          );
        }}
      </WithAccount>
    </Page>
  );
}
