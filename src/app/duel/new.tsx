import { router } from 'expo-router';
import { useState } from 'react';

import { tr } from '@/i18n';
import type { Person } from '@/lib/community';
import { plural } from '@/lib/format';
import { createDuel } from '@/lib/together';
import { Info } from '@/ui/blocks';
import { notice } from '@/ui/dialogs';
import { Button, Chip, Page, Row, Txt } from '@/ui/kit';
import { attempt, WithAccount } from '@/ui/social';
import { FriendPicker, LiftPicker } from '@/ui/together';

export default function DuelNew() {
  const [friend, setFriend] = useState<Person | null>(null);
  const [exercise, setExercise] = useState<string | null>(null);
  const [days, setDays] = useState(14);
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <WithAccount>
        {(me) => (
          <>
            <Info icon="swap" title={tr('Ici, on compare les progrès')} text={tr('Chacun part de son propre record. On voit des pourcentages, jamais les kilos de l’autre.')} />
            <FriendPicker me={me} value={friend?.id ?? null} onChange={setFriend} />
            <LiftPicker value={exercise} onChange={setExercise} />
            <Txt v="label">{tr('Durée')}</Txt>
            <Row style={{ flexWrap: 'wrap' }}>
              {[7, 14, 28].map((d) => <Chip key={d} label={plural(d / 7, 'semaine')} on={d === days} onPress={() => setDays(d)} />)}
            </Row>
            <Button
              label={friend ? tr('Défier {0}', friend.display_name) : tr('Choisis un ami')} busy={busy} disabled={!friend || !exercise}
              onPress={async () => {
                if (!friend || !exercise) return;
                setBusy(true);
                if (await attempt(() => createDuel(friend.id, exercise, days))) {
                  router.back();
                  notice(tr('Duel proposé'), tr('Il commence dès que {0} accepte.', friend.display_name));
                }
                setBusy(false);
              }}
            />
          </>
        )}
      </WithAccount>
    </Page>
  );
}
