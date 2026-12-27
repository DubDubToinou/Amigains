import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { DUEL_COINS } from '@/lib/economy';
import { dayKey, dayLabel, num, plural } from '@/lib/format';
import { syncWorkouts } from '@/lib/sync';
import { answerDuel, deleteDuel, duelEnd, duelLeft, fetchDuel } from '@/lib/together';
import { addBonus, useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import { Coins } from '@/ui/game';
import { useLoad, useNow } from '@/ui/hooks';
import { Button, Card, Empty, GlossCard, ListRow, Loading, Meter, Page, Row, Txt } from '@/ui/kit';
import { attempt, Avatar, WithAccount } from '@/ui/social';
import { useColors } from '@/ui/theme';
import { CheerRow, Failed } from '@/ui/together';

export default function DuelScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Page><WithAccount>{(me) => <DuelView id={id} me={me} />}</WithAccount></Page>;
}

function DuelView({ id, me }: { id: string; me: string }) {
  const c = useColors();
  const today = dayKey(useNow(60000));
  const paid = useStore((s) => s.bonuses).some((b) => b.id === `duel:${id}`);
  const { data, error, reload } = useLoad(async () => {
    await syncWorkouts().catch(() => {});
    return fetchDuel(id);
  }, `${id} ${me}`);

  const duel = data?.duel;
  const score = (user: string) => data?.scores.find((s) => s.user_id === user);
  const other = duel && (duel.challenger.id === me ? duel.opponent : duel.challenger);
  const left = duel ? duelLeft(duel, today) : 0;
  const mine = Number(score(me)?.percent ?? 0);
  const theirs = Number(other ? (score(other.id)?.percent ?? 0) : 0);
  const over = duel?.status === 'active' && left < 0;
  const reward = mine > theirs ? DUEL_COINS.win : mine > 0 ? DUEL_COINS.progress : 0;

  useEffect(() => {
    if (over && reward) addBonus(`duel:${id}`, reward);
  }, [over, reward, id]);

  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  if (!duel || !other) return <Empty title="Duel indisponible" text="Il a été retiré ou n’est plus visible." />;
  const remove = async () => {
    if ((await confirm('Retirer ce duel ?', 'Il disparaîtra pour vous deux.', 'Retirer')) && (await attempt(() => deleteDuel(id)))) router.back();
  };

  if (duel.status !== 'active')
    return (
      <>
        <Txt v="title">{exerciseName(duel.exercise_id)}</Txt>
        <Txt c="muted">{duel.challenger.display_name} contre {duel.opponent.display_name}, {plural(duel.days / 7, 'semaine')}</Txt>
        {duel.status === 'declined' ? <Empty title="Duel refusé" text="Ce sera pour une autre fois." /> : duel.opponent.id === me ? (
          <>
            <Info icon="swap" title={`${duel.challenger.display_name} te défie`} text="On compare vos progrès en pourcentage. L’autre ne voit ni tes kilos ni tes séances." />
            <Button label="Accepter le duel" onPress={async () => { if (await attempt(() => answerDuel(id, true))) await reload(); }} />
            <Button kind="plain" label="Refuser" onPress={async () => { if (await attempt(() => answerDuel(id, false))) router.back(); }} />
          </>
        ) : <Info icon="timer" title="En attente" text={`Le duel commence dès que ${other.display_name} accepte.`} />}
        {duel.challenger.id === me || duel.status === 'declined' ? <Button kind="danger" label="Retirer ce duel" onPress={remove} /> : null}
      </>
    );

  const lead = mine === theirs ? 'Égalité parfaite' : mine > theirs ? (over ? 'Tu gagnes le duel' : 'Tu mènes') : `${other.display_name} ${over ? 'gagne le duel' : 'mène'}`;
  const max = Math.max(5, mine, theirs);
  return (
    <>
      <Txt v="title">Duel équitable</Txt>
      <Txt c="muted">
        {exerciseName(duel.exercise_id)}, {over ? `terminé le ${dayLabel(duelEnd(duel)!)}` : left ? `encore ${plural(left, 'jour')}` : 'dernier jour'}
      </Txt>
      <GlossCard>
        <Txt v="title" c="onGloss">{lead}</Txt>
        <Txt c="onGlossMuted">On compare les progrès, pas les kilos. Chacun part de son meilleur niveau des trois derniers mois.</Txt>
      </GlossCard>
      <Card>
        {[{ p: { ...other, id: me, display_name: 'Toi' }, v: mine, col: c.accent }, { p: other, v: theirs, col: c.goldFill }].map((x) => (
          <View key={x.p.id} style={{ gap: 8 }}>
            <Row>
              <Avatar person={x.p} />
              <View style={{ flex: 1 }}>
                <Txt v="strong">{x.p.display_name}</Txt>
                {score(x.p.id)?.ready ? null : <Txt v="small" c="muted">Pas encore de séance dans ce duel</Txt>}
              </View>
              <Txt v="title">+{num(x.v)} %</Txt>
            </Row>
            <Meter ratio={x.v / max} color={x.col} label={x.p.display_name} />
          </View>
        ))}
        <Txt v="small" c="muted">Seules les séries de 1 à 12 répétitions, avec une charge, comptent.</Txt>
      </Card>
      <Card>
        <Txt v="heading">Ce qui se joue</Txt>
        <ListRow title="Le gagnant" right={<Coins n={DUEL_COINS.win} />} />
        <ListRow title="L’autre" subtitle="Récompensé s’il a progressé" right={<Coins n={DUEL_COINS.progress} />} />
        {over && paid ? <Txt v="label" c="gold">Tes {num(reward)} jetons sont dans ton porte-monnaie.</Txt> : null}
      </Card>
      <CheerRow to={other.id} name={other.display_name} />
      {over ? <Button label="Prendre sa revanche" onPress={() => router.replace('/duel/new')} /> : null}
      <Button kind="danger" label="Retirer ce duel" onPress={remove} />
    </>
  );
}
