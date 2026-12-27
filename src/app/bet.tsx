import { useState } from 'react';

import { tr } from '@/i18n';
import { betState, STAKES } from '@/lib/economy';
import { addDays, dayKey, dayLabel, num, plural } from '@/lib/format';
import { isSession } from '@/lib/game';
import { isPaused } from '@/lib/pause';
import { addBet, useStore } from '@/store/store';
import { Disc, Info } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import { useNow, useProgress } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, GlossCard, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export default function BetScreen() {
  const c = useColors();
  const p = useProgress();
  const today = dayKey(useNow(60000));
  const bets = useStore((s) => s.bets);
  const pauses = useStore((s) => s.pauses);
  const workouts = useStore((s) => s.workouts);
  const [amount, setAmount] = useState(50);
  const [weeks, setWeeks] = useState(2);
  const sessions = workouts.filter(isSession);
  const all = bets.map((b) => ({ b, s: betState(b, sessions, pauses, today) })).reverse();
  const running = all.find((x) => x.s.status === 'running');
  const target = p.week.target * weeks;
  const deadline = addDays(today, weeks * 7 - 1);
  const paused = isPaused(pauses, today);

  return (
    <Page>
      <Txt v="title">{tr('Mise sur toi')}</Txt>
      <Txt c="muted">{tr('Tes jetons, pas ton argent.')}</Txt>
      {running ? (
        <GlossCard>
          <Txt c="onGlossMuted">{tr('Tu as misé')}</Txt>
          <Row>
            <Icon name="coin" size={34} color={c.goldFill} />
            <Txt v="hero" c="onGloss">{tr('{0} jetons', num(running.b.amount))}</Txt>
          </Row>
          <Txt v="strong" c="onGloss">{tr('{0} sur {1}, avant le {2}', plural(running.s.done, 'séance'), num(running.b.target), dayLabel(running.s.deadline))}</Txt>
          <Meter ratio={running.s.done / running.b.target} color={c.goldFill} label={tr('Séances faites')} />
        </GlossCard>
      ) : (
        <>
          <GlossCard>
            <Txt c="onGlossMuted">{tr('Tu mises')}</Txt>
            <Row>
              <Icon name="coin" size={34} color={c.goldFill} />
              <Txt v="hero" c="onGloss">{tr('{0} jetons', num(amount))}</Txt>
            </Row>
            <Txt v="strong" c="onGloss">{tr('sur {0} avant le {1}', plural(target, 'séance'), dayLabel(deadline))}</Txt>
          </GlossCard>
          <Card>
            <Txt v="strong">{tr('Ma mise')}</Txt>
            <Row style={{ flexWrap: 'wrap' }}>{STAKES.map((n) => <Chip key={n} label={num(n)} on={n === amount} onPress={() => setAmount(n)} />)}</Row>
            <Txt v="strong">{tr('Pendant')}</Txt>
            <Row style={{ flexWrap: 'wrap' }}>{[2, 4].map((n) => <Chip key={n} label={tr('{0} semaines', n)} on={n === weeks} onPress={() => setWeeks(n)} />)}</Row>
            <Txt v="small" c="muted">{tr('Le nombre de séances suit ton objectif : {0} par semaine.', p.week.target)}</Txt>
          </Card>
        </>
      )}
      <Card>
        <ListRow title={tr('Si tu réussis')} subtitle={tr('Tu récupères le double')} left={<Disc icon="check" bg={c.goldFill} fg={c.onGold} />} right={<Txt v="strong" c="gold">{num(2 * (running?.b.amount ?? amount))}</Txt>} />
        <ListRow title={tr('Si tu rates')} subtitle={tr('Ta mise est perdue, rien de plus')} left={<Disc icon="heart" />} right={<Txt v="strong">0</Txt>} />
      </Card>
      {running ? null : (
        <Button
          label={p.coins < amount ? tr('Il te manque {0}', plural(amount - p.coins, 'jeton')) : tr('Je mise')} disabled={p.coins < amount || paused}
          onPress={async () => {
            if (await confirm(tr('Miser {0} jetons ?', num(amount)), tr('Ils sont bloqués jusqu’à la fin. Tu ne peux avoir qu’une mise à la fois.'), tr('Je mise'))) addBet(amount, target, deadline);
          }}
        />
      )}
      {paused ? <Txt v="small" c="muted">{tr('Tu es en pause. Reprends d’abord, puis mise sur toi.')}</Txt> : null}
      <Info icon="shield" title={tr('Une mise saine')} text={tr('Une pause protégée repousse l’échéance d’autant. Malade ou blessé, ne t’entraîne pas pour des jetons.')} />
      {all.some((x) => x !== running) ? (
        <Card>
          <Txt v="heading">{tr('Tes mises passées')}</Txt>
          {all.filter((x) => x !== running).map(({ b, s }) => (
            <ListRow key={b.id} title={s.status === 'won' ? tr('Réussie : +{0}', num(b.amount)) : tr('Ratée : −{0}', num(b.amount))} subtitle={tr('{0} sur {1}', plural(s.done, 'séance'), num(b.target))} />
          ))}
        </Card>
      ) : null}
      <Txt v="small" c="muted" style={{ textAlign: 'center' }}>{tr('Les jetons ne s’achètent pas et ne valent rien hors de l’application.')}</Txt>
    </Page>
  );
}
