import { router } from 'expo-router';
import type { ComponentType } from 'react';

import { PREMIUM_WEEK } from '@/lib/economy';
import { dayKey, dayLabel, num, plural } from '@/lib/format';
import { allowedPeriod, periodLocked, usePremium } from '@/lib/premium';
import { timeLabel } from '@/lib/schedule';
import { PERIODS, type Period } from '@/lib/stats';
import { buy } from '@/store/store';

import { confirm } from './dialogs';
import { useProgress } from './hooks';
import { Icon } from './icons';
import { Button, Card, Meter, Page, Row, Segmented, Txt } from './kit';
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

/** Une semaine de Premium contre des jetons gagnés. Rien à montrer aux abonnés, ni tant que tout est ouvert. */
export function PremiumWeek() {
  const c = useColors();
  const { coins } = useProgress();
  const { access, weekUntil } = usePremium();
  if (access !== 'free') return null;
  const { id, name, price, days } = PREMIUM_WEEK;
  const missing = price - coins;
  const end = weekUntil ? `${dayLabel(dayKey(weekUntil))} à ${timeLabel({ hour: new Date(weekUntil).getHours(), minute: new Date(weekUntil).getMinutes() })}` : null;
  const pay = async () => {
    const left = `Il t’en restera ${num(coins - price)}.`;
    if (await confirm(weekUntil ? 'Ajouter une semaine ?' : 'Prendre une semaine de Premium ?', `${num(price)} jetons pour ${days} jours. ${left} Aucun paiement, aucun abonnement.`, weekUntil ? 'Ajouter' : 'Prendre'))
      buy(id, price);
  };
  return (
    <Card>
      <Row>
        <Icon name="coin" size={24} color={c.gold} />
        <Txt v="heading" style={{ flex: 1 }}>{end ? 'Ta semaine Premium' : name}</Txt>
        <Txt v="strong" c="gold">{num(price)} jetons</Txt>
      </Row>
      <Txt c="muted">
        {end ? `Tout est ouvert jusqu’au ${end}. Une semaine de plus s’ajoute à la suite.`
          : 'Tout Premium pendant 7 jours, avec tes jetons gagnés à l’entraînement. Ça s’arrête tout seul.'}
      </Txt>
      {missing > 0 ? <Meter ratio={coins / price} color={c.goldFill} label={`${num(coins)} jetons sur ${num(price)}`} /> : null}
      <Button
        kind="plain" disabled={missing > 0} onPress={pay}
        label={missing > 0 ? `Encore ${plural(missing, 'jeton')}` : end ? 'Ajouter une semaine' : 'Prendre ma semaine'}
      />
    </Card>
  );
}

/** Écran de « Mon quotidien », réservé à Premium. */
export function dailyScreen(Screen: ComponentType) {
  return function DailyScreen() {
    const { locked } = usePremium();
    if (!locked) return <Screen />;
    return (
      <Page>
        <PremiumCard
          title="Mon quotidien"
          text="Bilan du matin, repas, compléments, météo du corps, jours de repos, soirée et montre : tout ce qui compte entre deux séances, au même endroit."
        />
      </Page>
    );
  };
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
