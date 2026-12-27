import { useState } from 'react';

import { tr } from '@/i18n';
import { duration } from '@/lib/format';

import { Button, Card, Page, Row, Txt } from './kit';

const MAX_MINUTES = 600;
const label = (min: number) => duration(min * 60000);

/** Question posée avant d'enregistrer une séance dont la durée semble fausse. */
export function DurationCheck({ minutes, suggested, onSave, onBack }: {
  minutes: number; suggested: number; onSave: (minutes: number | null) => void; onBack: () => void;
}) {
  const [value, setValue] = useState(suggested);
  const step = (d: number) => (
    <Button
      kind="plain" label={d > 0 ? `+${d}` : `−${-d}`} style={{ flex: 1, paddingHorizontal: 4 }}
      onPress={() => setValue((v) => Math.min(MAX_MINUTES, Math.max(1, v + d)))}
    />
  );
  return (
    <Page>
      <Txt v="title">{tr('Cette durée est-elle juste ?')}</Txt>
      <Txt c="muted">
        {suggested < minutes
          ? tr('Le chrono indique {0}, avec un long moment sans série. Tu as peut-être oublié de terminer ta séance.', label(minutes))
          : tr('Le chrono indique {0}, c’est peu pour toutes ces séries. Tu les as peut-être notées après coup.', label(minutes))}
      </Txt>
      <Card>
        <Txt v="small" c="muted" style={{ textAlign: 'center' }}>{tr('Durée proposée')}</Txt>
        <Txt v="hero" style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">{label(value)}</Txt>
        <Row style={{ gap: 6 }}>{step(-15)}{step(-5)}{step(-1)}{step(1)}{step(5)}{step(15)}</Row>
      </Card>
      <Button label={tr('Enregistrer {0}', label(value))} icon="check" onPress={() => onSave(value)} />
      <Button kind="plain" label={tr('Garder {0}', label(minutes))} onPress={() => onSave(null)} />
      <Button kind="plain" label={tr('Continuer la séance')} onPress={onBack} />
    </Page>
  );
}
