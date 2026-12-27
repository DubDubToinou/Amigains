import { router } from 'expo-router';
import { useState } from 'react';

import type { Person } from '@/lib/community';
import { createLive } from '@/lib/together';
import { startEmpty, useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { Button, Page } from '@/ui/kit';
import { attempt, WithAccount } from '@/ui/social';
import { FriendPicker } from '@/ui/together';

export default function LiveNew() {
  const active = useStore((s) => s.active);
  const [friend, setFriend] = useState<Person | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <WithAccount>
        {(me) => (
          <>
            <Info icon="timer" title="Chacun dans sa salle, en même temps" text="Vous n’avez pas besoin de faire les mêmes exercices. Seuls les repos sont partagés." />
            <FriendPicker me={me} value={friend?.id ?? null} onChange={setFriend} />
            <Button
              label={friend ? `Inviter ${friend.display_name}` : 'Choisis un ami'} disabled={!friend} busy={busy}
              onPress={async () => {
                if (!friend) return;
                setBusy(true);
                await attempt(async () => {
                  const id = await createLive(friend.id);
                  if (!active) startEmpty();
                  router.replace({ pathname: '/live/[id]', params: { id } });
                });
                setBusy(false);
              }}
            />
            <Info icon="shield" title="Ce que l’autre voit" text="L’exercice en cours et ta dernière série, le temps de la séance. Rien n’est gardé ensuite." />
          </>
        )}
      </WithAccount>
    </Page>
  );
}
