import { router, useLocalSearchParams } from 'expo-router';

import { tr } from '@/i18n';
import { fetchLikers } from '@/lib/community';
import { useLoad } from '@/ui/hooks';
import { Card, Empty, ListRow, Loading, Page } from '@/ui/kit';
import { Avatar, WithAccount } from '@/ui/social';
import { Failed } from '@/ui/together';

export default function Likes() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Page><WithAccount>{() => <Likers id={id} />}</WithAccount></Page>;
}

function Likers({ id }: { id: string }) {
  const { data, error, reload } = useLoad(() => fetchLikers(id), id);
  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  if (!data.length) return <Empty title={tr('Rien pour l’instant')} text={tr('Personne n’aime encore cette publication.')} />;
  return (
    <Card style={{ paddingVertical: 8 }}>
      {data.map((p) => (
        <ListRow
          key={p.id} left={<Avatar person={p} />} title={p.display_name} subtitle={`@${p.username}`}
          onPress={() => router.push({ pathname: '/user/[id]', params: { id: p.id } })}
        />
      ))}
    </Card>
  );
}
