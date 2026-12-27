import { router } from 'expo-router';

import { allowedPeriod, periodLocked, usePremium } from '@/lib/premium';
import { PERIODS, type Period } from '@/lib/stats';

import { Icon } from './icons';
import { Button, Card, Row, Segmented, Txt } from './kit';
import { useColors } from './theme';

export const openPremium = () => router.push('/premium');

/** Remplace un contenu réservé : ce qu'il apporte, puis le chemin vers l'offre. */
export function PremiumCard({ title, text }: { title: string; text: string }) {
  const c = useColors();
  return (
    <Card>
      <Row>
        <Icon name="star" size={24} color={c.gold} />
        <Txt v="heading" style={{ flex: 1 }}>{title}</Txt>
      </Row>
      <Txt c="muted">{text}</Txt>
      <Button label="Découvrir Premium" onPress={openPremium} />
    </Card>
  );
}

/** Choix de la période. Les périodes réservées portent un cadenas et mènent à l'offre. */
export function PeriodPicker({ value, onChange }: { value: Period; onChange: (p: Period) => void }) {
  const { locked } = usePremium();
  return (
    <Segmented<Period>
      options={PERIODS.map((p) => ({ ...p, locked: periodLocked(p.value, locked) }))} value={allowedPeriod(value, locked)}
      onChange={(p) => (periodLocked(p, locked) ? openPremium() : onChange(p))}
    />
  );
}
