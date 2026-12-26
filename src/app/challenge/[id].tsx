import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { deleteChallenge, fetchChallenge, fetchLeaderboard, joinChallenge, leaveChallenge } from '@/lib/community';
import { dayLabel, plural } from '@/lib/format';
import { syncWorkouts } from '@/lib/sync';
import { confirm } from '@/ui/dialogs';
import { useLoad } from '@/ui/hooks';
import { Button, Card, Empty, Loading, Meter, Page, Txt } from '@/ui/kit';
import { attempt, metricText, RankRow, SafetyMenu, WithAccount } from '@/ui/social';

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Page><WithAccount>{(me) => <ChallengeView id={id} me={me} />}</WithAccount></Page>;
}

function ChallengeView({ id, me }: { id: string; me: string }) {
  const [menu, setMenu] = useState(false);
  const { data, error, reload } = useLoad(async () => {
    await syncWorkouts().catch(() => {});
    const [challenge, ranks] = await Promise.all([fetchChallenge(id, me), fetchLeaderboard(id)]);
    return { challenge, ranks };
  }, `${id} ${me}`);
  if (!data) return error ? <Empty title="Chargement impossible" text={error} /> : <Loading />;
  const { challenge: ch, ranks } = data;
  if (!ch) return <Empty title="Défi indisponible" text="Il a été supprimé ou n’est pas visible." />;
  const mine = ranks.find((r) => r.user_id === me);
  const creator = ch.creator_id === me;
  return (
    <>
      <Txt v="hero">{ch.title}</Txt>
      <Txt c="muted">
        {metricText(ch.metric, ch.target)}, du {dayLabel(ch.starts_on)} au {dayLabel(ch.ends_on)}. {plural(ch.members, 'participant')}.
      </Txt>
      {mine ? (
        <Card>
          <Txt v="heading">{mine.score >= ch.target ? 'Défi réussi' : 'Ta progression'}</Txt>
          <Meter ratio={mine.score / ch.target} label="Ta progression" />
          <Txt v="small" c="muted">{metricText(ch.metric, mine.score)} sur {metricText(ch.metric, ch.target)}</Txt>
        </Card>
      ) : (
        <Button label="Rejoindre le défi" onPress={async () => { if (await attempt(() => joinChallenge(id))) await reload(); }} />
      )}
      <Card>
        <Txt v="heading">Classement</Txt>
        {ranks.map((r, i) => (
          <RankRow key={r.user_id} rank={i + 1} me={me} person={{ ...r, id: r.user_id }} value={metricText(ch.metric, r.score)} />
        ))}
        {ranks.length ? null : <Txt c="muted">Personne n’a encore rejoint ce défi.</Txt>}
      </Card>
      {mine ? (
        <Button
          kind="plain" label="Quitter le défi"
          onPress={async () => { if (await attempt(() => leaveChallenge(id, me))) await reload(); }}
        />
      ) : null}
      {creator ? (
        <Button
          kind="danger" label="Supprimer le défi"
          onPress={async () => {
            if ((await confirm('Supprimer ce défi ?', 'Il disparaîtra pour tous les participants.', 'Supprimer')) &&
              (await attempt(() => deleteChallenge(id)))) router.back();
          }}
        />
      ) : (
        <Button kind="plain" label="Signaler ce défi" onPress={() => setMenu(!menu)} />
      )}
      {menu ? <SafetyMenu type="challenge" id={id} authorId={ch.creator_id} onHidden={() => router.back()} /> : null}
    </>
  );
}
