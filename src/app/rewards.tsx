import { router } from 'expo-router';
import { View } from 'react-native';

import { MODE_NOTE } from '@/lib/daily';
import { INVITE_COINS } from '@/lib/economy';
import { num, plural } from '@/lib/format';
import { REWARDS } from '@/lib/game';
import { usePremium } from '@/lib/premium';
import { Disc } from '@/ui/blocks';
import { BadgeTile, QuestList } from '@/ui/game';
import { useDayPlan, useProgress } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Card, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export default function Rewards() {
  const c = useColors();
  const { onSale } = usePremium();
  const p = useProgress();
  const plan = useDayPlan();
  const of = (period: string) => p.quests.filter((q) => q.period === period);
  const r = REWARDS;
  return (
    <Page>
      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1, gap: 2 }}>
          <Icon name="flame" size={28} color={p.streak ? c.streak : c.bar} />
          <Txt v="hero">{num(p.streak)}</Txt>
          <Txt v="small" c="muted">{p.streak >= 2 ? 'semaines' : 'semaine'} de streak. Record : {num(p.bestStreak)}</Txt>
        </Card>
        <Card style={{ flex: 1, gap: 2 }}>
          <Icon name="coin" size={28} color={c.gold} />
          <Txt v="hero">{num(p.coins)}</Txt>
          <Txt v="small" c="muted">jetons, gagnés à l’entraînement</Txt>
        </Card>
      </Row>
      <Card style={{ paddingVertical: 8 }}>
        <ListRow title="La boutique" subtitle={p.shields ? `${plural(p.shields, 'bouclier')} en réserve` : 'Bouclier de streak, disques à collectionner'} left={<Disc icon="bag" />} onPress={() => router.push('/shop')} />
        <ListRow title="Mise sur toi" subtitle="Tes jetons, pas ton argent" left={<Disc icon="flag" />} onPress={() => router.push('/bet')} />
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="heading">Niveau {num(p.level)}</Txt>
          <Txt c="muted">{num(p.levelXp)} / {num(p.levelSpan)} XP</Txt>
        </Row>
        <Meter ratio={p.levelXp / p.levelSpan} label={`Niveau ${p.level}`} />
      </Card>
      <QuestList title="Défis du jour" note={MODE_NOTE[plan.mode]} quests={of('day')} />
      <QuestList title="Quêtes de la semaine" quests={of('week')} />
      <QuestList title="Défi du mois" quests={of('month')} />
      <Card>
        <Txt v="heading">Badges : {num(p.badges.filter((b) => b.done).length)} sur {num(p.badges.length)}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: '3%', rowGap: 8 }}>
          {p.badges.map((b) => <BadgeTile key={b.id} badge={b} />)}
        </View>
      </Card>
      <Card>
        <Txt v="heading">Comment gagner</Txt>
        <Txt>Séance d’au moins {r.minSets} séries, ou de {r.minEnduranceSec / 60} minutes de cardio : {r.xp.session} XP et {r.coins.session} jetons.</Txt>
        <Txt>Chaque exercice : {r.xp.exercise} XP et {r.coins.exercise} jetons. Chaque série : {r.xp.set} XP.</Txt>
        <Txt>Record battu : {r.xp.record} XP et {r.coins.record} jetons.</Txt>
        <Txt>Retour après {r.comebackDays} jours sans séance : {r.coins.comeback} jetons.</Txt>
        <Txt>Jour de repos actif{onSale ? ', avec Premium' : ''} : {r.coins.rest} jetons, {r.maxRests} fois par semaine au plus.</Txt>
        <Txt>Nouvel ami invité, à sa première séance : {INVITE_COINS.host} jetons pour toi, {INVITE_COINS.guest} pour ton ami. {INVITE_COINS.max} amis au plus.</Txt>
        <Txt c="muted">
          Le streak compte les semaines où tu atteins ton objectif ({plural(p.week.target, 'séance')}). Au-delà de{' '}
          {r.maxExercises} exercices et {r.maxSets} séries, une séance ne rapporte pas plus : inutile de forcer.
        </Txt>
      </Card>
    </Page>
  );
}
