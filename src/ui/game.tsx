import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { num, plural } from '@/lib/format';
import type { Badge, Quest } from '@/lib/game';

import { Icon, type IconName } from './icons';
import { Card, Meter, Row, Txt } from './kit';
import { useColors } from './theme';

const Stat = ({ value, unit, gloss }: { value: number; unit: string; gloss?: boolean }) => (
  <Txt v="small" c={gloss ? 'onGlossMuted' : 'muted'}>
    <Txt v="strong" c={gloss ? 'onGloss' : 'text'}>{num(value)}</Txt> {unit}
  </Txt>
);

/** Régularité, jetons et niveau, en toutes lettres. `gloss` sur l'aplat vert. */
export function Wallet({ streak, coins, level, gloss }: { streak: number; coins: number; level: number; gloss?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityHint="Ouvre les récompenses" onPress={() => router.push('/rewards')}
      accessibilityLabel={`Streak de ${plural(streak, 'semaine')}, ${plural(coins, 'jeton')}, niveau ${level}`}
      style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}>
      <Row style={{ gap: 16, flexWrap: 'wrap' }}>
        <Stat gloss={gloss} value={streak} unit={streak >= 2 ? 'semaines' : 'semaine'} />
        <Stat gloss={gloss} value={coins} unit={coins >= 2 ? 'jetons' : 'jeton'} />
        <Txt v="small" c={gloss ? 'onGlossMuted' : 'muted'}>Niveau <Txt v="strong" c={gloss ? 'onGloss' : 'text'}>{num(level)}</Txt></Txt>
      </Row>
    </Pressable>
  );
}

export function Coins({ n }: { n: number }) {
  const c = useColors();
  return (
    <View accessible accessibilityLabel={`${n} jetons`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Txt v="label" c="muted">+{num(n)}</Txt>
      <Icon name="coin" size={16} color={c.gold} />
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
        <View key={q.id} style={{ gap: 8 }}>
          <Row style={{ alignItems: 'baseline' }}>
            <Txt c={q.done ? 'muted' : 'text'} style={{ flex: 1 }}>{q.label}</Txt>
            {q.done ? <Icon name="check" size={16} color={c.accent} /> : (
              <Txt v="small" c="muted">{num(Math.floor(q.current))} sur {num(q.target)}</Txt>
            )}
            <Coins n={q.coins} />
          </Row>
          {q.done || !q.current ? null : <Meter ratio={q.current / q.target} label={q.label} />}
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
      accessible accessibilityLabel={`${badge.label}, ${badge.done ? 'obtenu' : `${badge.current} sur ${badge.target}`}`}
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
