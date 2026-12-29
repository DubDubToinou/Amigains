import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { DEFAULT_LOOK } from '@/data/avatar';
import { tr } from '@/i18n';
import { levelItems } from '@/lib/avatar';
import { MODE_NOTE } from '@/lib/daily';
import { INVITE_COINS, levelBonus } from '@/lib/economy';
import { num, plural } from '@/lib/format';
import { REWARDS } from '@/lib/game';
import { usePremium } from '@/lib/premium';
import { useStore } from '@/store/store';
import { AvatarArt } from '@/ui/avatar';
import { Disc } from '@/ui/blocks';
import { BadgeTile, QuestList } from '@/ui/game';
import { useDayPlan, useFeature, useProgress } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Card, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export default function Rewards() {
  const c = useColors();
  const { onSale } = usePremium();
  const p = useProgress();
  const withBets = useFeature('bets');
  const plan = useDayPlan();
  const look = useStore((s) => s.look) ?? DEFAULT_LOOK;
  const of = (period: string) => p.quests.filter((q) => q.period === period);
  const r = REWARDS;
  return (
    <Page>
      <Row style={{ alignItems: 'stretch' }}>
        <Card style={{ flex: 1, gap: 2 }}>
          <Icon name="flame" size={28} color={p.streak ? c.streak : c.bar} />
          <Txt v="hero">{num(p.streak)}</Txt>
          <Txt v="small" c="muted">{tr('{0} de streak. Record : {1}', p.streak >= 2 ? tr('semaines') : tr('semaine'), num(p.bestStreak))}</Txt>
        </Card>
        <Card style={{ flex: 1, gap: 2 }}>
          <Icon name="coin" size={28} color={c.gold} />
          <Txt v="hero">{num(p.coins)}</Txt>
          <Txt v="small" c="muted">{tr('jetons, gagnés à l’entraînement')}</Txt>
        </Card>
      </Row>
      <Card style={{ paddingVertical: 8 }}>
        <ListRow title={tr('La boutique')} subtitle={p.shields ? tr('{0} en réserve', plural(p.shields, 'bouclier')) : tr('Bouclier de streak, disques à collectionner')} left={<Disc icon="bag" />} onPress={() => router.push('/shop')} />
        {withBets ? <ListRow title={tr('Mise sur toi')} subtitle={tr('Tes jetons, pas ton argent')} left={<Disc icon="flag" />} onPress={() => router.push('/bet')} /> : null}
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="heading">{tr('Niveau {0}', num(p.level))}</Txt>
          <Txt c="muted">{tr('{0} / {1} XP', num(p.levelXp), num(p.levelSpan))}</Txt>
        </Row>
        <Meter ratio={p.levelXp / p.levelSpan} label={tr('Niveau {0}', p.level)} />
        <Txt v="small" c="muted">{tr('Au niveau {0}, tu reçois {1} jetons.', num(p.level + 1), num(levelBonus(p.level + 1)))}</Txt>
        <Txt v="strong">{tr('Offerts à ton avatar')}</Txt>
        <Row style={{ gap: 6, alignItems: 'flex-start' }}>
          {levelItems().map(({ slot, item, level }) => {
            const won = level <= p.level;
            return (
              <Pressable
                key={item.id} accessibilityRole="button" onPress={() => router.push('/avatar')} style={{ flex: 1, alignItems: 'center', gap: 4 }}
                accessibilityLabel={`${item.name}, ${won ? tr('obtenu') : tr('Offert au niveau {0}', level)}`}>
                <View style={{ width: '100%', aspectRatio: 0.72, borderRadius: 10, overflow: 'hidden', backgroundColor: slot === 'decor' ? item.color : '#DCEBE3', opacity: won ? 1 : 0.55 }}>
                  <AvatarArt look={{ ...look, [slot]: item.id }} decor={slot === 'decor'} crop={slot === 'head' ? 'visage' : 'corps'} />
                </View>
                <Txt v="small" style={{ textAlign: 'center' }}>{item.name}</Txt>
                {won ? <Icon name="check" size={16} color={c.gold} /> : <Txt v="small" c="muted">{tr('Niv. {0}', level)}</Txt>}
              </Pressable>
            );
          })}
        </Row>
      </Card>
      <QuestList title={tr('Défis du jour')} note={MODE_NOTE[plan.mode]} quests={of('day')} />
      <QuestList title={tr('Quêtes de la semaine')} quests={of('week')} />
      <QuestList title={tr('Défi du mois')} quests={of('month')} />
      <Card>
        <Txt v="heading">{tr('Badges : {0} sur {1}', num(p.badges.filter((b) => b.done).length), num(p.badges.length))}</Txt>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: '3%', rowGap: 8 }}>
          {p.badges.map((b) => <BadgeTile key={b.id} badge={b} />)}
        </View>
      </Card>
      <Card>
        <Txt v="heading">{tr('Comment gagner')}</Txt>
        <Txt>{tr('Séance d’au moins {0} séries, ou de {1} minutes de cardio : {2} XP et {3} jetons.', r.minSets, r.minEnduranceSec / 60, r.xp.session, r.coins.session)}</Txt>
        <Txt>{tr('Chaque exercice : {0} XP et {1} jetons. Chaque série : {2} XP.', r.xp.exercise, r.coins.exercise, r.xp.set)}</Txt>
        <Txt>{tr('Record battu : {0} XP et {1} jetons.', r.xp.record, r.coins.record)}</Txt>
        <Txt>{tr('Niveau gagné : {0} jetons, et {1} tous les cinq niveaux.', levelBonus(2), levelBonus(5))}</Txt>
        <Txt>{tr('Retour après {0} jours sans séance : {1} jetons.', r.comebackDays, r.coins.comeback)}</Txt>
        <Txt>{tr('Jour de repos actif{0} : {1} jetons, {2} fois par semaine au plus.', onSale ? tr(', avec Premium') : '', r.coins.rest, r.maxRests)}</Txt>
        <Txt>{tr('Nouvel ami invité, à sa première séance : {0} jetons pour toi, {1} pour ton ami. {2} amis au plus.', INVITE_COINS.host, INVITE_COINS.guest, INVITE_COINS.max)}</Txt>
        <Txt c="muted">
          {tr('Le streak compte les semaines où tu atteins ton objectif ({0}). Au-delà de {1} exercices et {2} séries, une séance ne rapporte pas plus : inutile de forcer.', plural(p.week.target, 'séance'), r.maxExercises, r.maxSets)}
        </Txt>
      </Card>
    </Page>
  );
}
