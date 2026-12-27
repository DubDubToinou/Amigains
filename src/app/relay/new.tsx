import { router } from 'expo-router';
import { useState } from 'react';

import { OBJECTIVES, PROGRAMS } from '@/data/programs';
import { savedName, tr } from '@/i18n';
import { plural } from '@/lib/format';
import { newId } from '@/lib/id';
import { createRelay, type RelayItem } from '@/lib/together';
import { useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { notice } from '@/ui/dialogs';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, Field, ListRow, Page, Row, Txt } from '@/ui/kit';
import { attempt, WithAccount } from '@/ui/social';
import { useColors } from '@/ui/theme';

export default function RelayNew() {
  const c = useColors();
  const routines = useStore((s) => s.routines).filter((r) => r.exercises.length);
  const o = OBJECTIVES[useStore((s) => s.settings.objective)];
  const options: { id: string; name: string; items: RelayItem[] }[] = [
    ...routines.map((r) => ({ id: r.id, name: r.name, items: r.exercises })),
    ...PROGRAMS.map((p) => ({
      id: p.id, name: p.name, items: p.exerciseIds.map((exerciseId) => ({ id: newId(), exerciseId, sets: o.sets, reps: o.reps, restSec: o.restSec })),
    })),
  ];
  const [picked, setPicked] = useState(options[0].id);
  const [title, setTitle] = useState('');
  const [weeks, setWeeks] = useState(8);
  const [busy, setBusy] = useState(false);
  return (
    <Page>
      <WithAccount>
        {() => (
          <>
            <Info icon="swap" title={tr('Un programme qui passe de main en main')} text={tr('Tu le fais, tu laisses un conseil, puis tu le transmets à un ami. Son conseil s’ajoute au tien, et ainsi de suite.')} />
            <Field label={tr('Son nom')} placeholder={tr('Force en 8 semaines')} value={title} onChangeText={setTitle} maxLength={60} />
            <Txt v="label">{tr('Durée')}</Txt>
            <Row style={{ flexWrap: 'wrap' }}>{[4, 6, 8, 12].map((n) => <Chip key={n} label={tr('{0} semaines', n)} on={n === weeks} onPress={() => setWeeks(n)} />)}</Row>
            <Card>
              <Txt v="heading">{tr('Quel programme ?')}</Txt>
              {options.map((x) => (
                <ListRow
                  key={x.id} title={savedName(x.name)} subtitle={plural(x.items.length, 'exercice')} onPress={() => setPicked(x.id)}
                  right={x.id === picked ? <Icon name="check" color={c.accent} /> : <Txt> </Txt>}
                />
              ))}
            </Card>
            <Button
              label={tr('Lancer le relais')} busy={busy}
              onPress={async () => {
                if (title.trim().length < 3) return notice(tr('Nom trop court'), tr('Écris au moins 3 caractères.'));
                setBusy(true);
                await attempt(async () => {
                  const id = await createRelay(title, weeks, options.find((x) => x.id === picked)!.items);
                  router.replace({ pathname: '/relay/[id]', params: { id } });
                });
                setBusy(false);
              }}
            />
          </>
        )}
      </WithAccount>
    </Page>
  );
}
