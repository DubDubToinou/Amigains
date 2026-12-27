import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { tr } from '@/i18n';
import { num } from '@/lib/format';
import type { Badge, Quest } from '@/lib/game';

import { Icon, type IconName } from './icons';
import { Card, Meter, Row, Txt } from './kit';
import { useColors } from './theme';

function Stat({ icon, color, value, label }: { icon: IconName; color: string; value: string; label: string }) {
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Icon name={icon} size={22} color={color} />
      <Txt v="heading">{value}</Txt>
    </View>
  );
}

export function Wallet({ streak, coins, level }: { streak: number; coins: number; level: number }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityHint={tr('Ouvre les récompenses')} onPress={() => router.push('/rewards')}>
      <Row style={{ gap: 14 }}>
        <Stat icon="flame" color={streak ? c.streak : c.bar} value={num(streak)} label={tr('Streak de {0} semaines', streak)} />
        <Stat icon="coin" color={c.gold} value={num(coins)} label={tr('{0} jetons', coins)} />
        <Stat icon="bolt" color={c.xp} value={num(level)} label={tr('Niveau {0}', level)} />
      </Row>
    </Pressable>
  );
}

export function Coins({ n }: { n: number }) {
  const c = useColors();
  return (
    <View accessible accessibilityLabel={tr('{0} jetons', n)} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <Txt v="strong">+{num(n)}</Txt>
      <Icon name="coin" size={18} color={c.gold} />
    </View>
  );
}

export function QuestList({ title, quests, note }: { title: string; quests: Quest[]; note?: string }) {
  const c = useColors();
  return (
    <Card>
      <Txt v="heading">{title}</Txt>
      {note ? <Txt v="small" c="muted">{note}</Txt> : null}
      {quests.map((q) => (
        <View key={q.id} style={{ gap: 6 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt style={{ flex: 1 }}>{q.label}</Txt>
            {q.done ? <Icon name="check" size={20} color={c.gold} /> : null}
            <Coins n={q.coins} />
          </Row>
          <Meter ratio={q.current / q.target} color={q.done ? c.goldFill : c.accent} label={q.label} />
          {q.target > 1 ? (
            <Txt v="small" c="muted">{tr('{0} sur {1}', num(Math.floor(q.current)), num(q.target))}</Txt>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

const BADGE_ICON: Record<Badge['kind'], IconName> = {
  sessions: 'exercises', streak: 'flame', volume: 'trophy', exercises: 'star', records: 'medal',
};

export function BadgeTile({ badge }: { badge: Badge }) {
  const c = useColors();
  return (
    <View
      accessible accessibilityLabel={`${badge.label}, ${badge.done ? tr('obtenu') : tr('{0} sur {1}', badge.current, badge.target)}`}
      style={{ width: '31%', alignItems: 'center', gap: 6, paddingVertical: 8 }}>
      <View
        style={{
          width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center',
          backgroundColor: badge.done ? c.goldFill : c.sunken,
          borderWidth: badge.done ? 0 : 2, borderColor: c.line,
        }}>
        <Icon name={badge.done ? BADGE_ICON[badge.kind] : 'lock'} size={badge.done ? 30 : 22} color={badge.done ? c.onGold : c.muted} />
      </View>
      <Txt v="small" style={{ textAlign: 'center' }} c={badge.done ? 'text' : 'muted'}>{badge.label}</Txt>
      {badge.done ? null : <Txt v="small" c="muted">{num(badge.current)} / {num(badge.target)}</Txt>}
    </View>
  );
}
