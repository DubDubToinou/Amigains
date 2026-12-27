import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { exerciseName, getExercise, searchExercises } from '@/data/catalog';
import { tr } from '@/i18n';
import type { Person } from '@/lib/community';
import { CHEERS, fetchFriendList, sendCheer } from '@/lib/together';
import { bestOf } from '@/lib/workout';
import { useStore } from '@/store/store';

import { useLoad } from './hooks';
import { Icon } from './icons';
import { Button, Card, Chip, Empty, Field, ListRow, Loading, Row, Txt } from './kit';
import { attempt, Avatar } from './social';
import { useColors } from './theme';

export const Failed = ({ text, retry }: { text: string; retry: () => void }) => (
  <Empty title={tr('Chargement impossible')} text={text} action={<Button kind="plain" label={tr('Réessayer')} onPress={retry} />} />
);

/** Un ami à choisir. Les amis sont les abonnements réciproques. */
export function FriendPicker({ me, value, onChange, except = [], title = tr('Avec qui ?') }: {
  me: string; value: string | null; onChange: (p: Person) => void; except?: string[]; title?: string;
}) {
  const c = useColors();
  const { data, error, reload } = useLoad(() => fetchFriendList(me), me);
  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  const list = data.filter((p) => !except.includes(p.id));
  if (!list.length)
    return (
      <Empty
        title={data.length ? tr('Tous tes amis y sont déjà') : tr('Il te faut un ami')}
        text={tr('Vous êtes amis quand vous vous abonnez l’un à l’autre.')}
        action={<Button kind="plain" icon="search" label={tr('Trouver des amis')} onPress={() => router.push('/people')} />}
      />
    );
  return (
    <Card>
      <Txt v="heading">{title}</Txt>
      {list.map((p) => (
        <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ checked: p.id === value }} onPress={() => onChange(p)}>
          <Row style={{ minHeight: 48 }}>
            <Avatar person={p} size={38} />
            <Txt v="strong" style={{ flex: 1 }}>{p.display_name}</Txt>
            {p.id === value ? <Icon name="check" color={c.accent} /> : null}
          </Row>
        </Pressable>
      ))}
    </Card>
  );
}

/** Exercice avec charge, les miens d'abord. */
export function LiftPicker({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }) {
  const workouts = useStore((s) => s.workouts);
  const [query, setQuery] = useState('');
  if (value)
    return (
      <Card style={{ paddingVertical: 8 }}>
        <ListRow title={exerciseName(value)} subtitle={tr('Toucher pour changer')} onPress={() => onChange(null)} />
      </Card>
    );
  const mine = [...new Set(workouts.slice(0, 30).flatMap((w) => w.exercises.map((e) => e.exerciseId)))].filter((id) => bestOf(workouts, id).e1rm > 0);
  const found = query.trim()
    ? searchExercises({ query }).filter((e) => e.mode === 'reps' && !e.stretch && e.equipment !== 'poids-du-corps').slice(0, 6)
    : [...mine, '25', '43', '32'].filter((id, i, l) => l.indexOf(id) === i).slice(0, 5).flatMap((id) => getExercise(id) ?? []);
  return (
    <Card>
      <Field label={tr('Sur quel exercice ?')} placeholder={tr('Rechercher')} value={query} onChangeText={setQuery} autoCorrect={false} />
      {found.map((e) => <ListRow key={e.id} title={e.name} onPress={() => onChange(e.id)} />)}
      {found.length ? null : <Txt c="muted">{tr('Aucun exercice trouvé.')}</Txt>}
    </Card>
  );
}

/** Encouragements tout prêts : pas de texte libre, donc rien à modérer. */
export function CheerRow({ to, name }: { to: string; name: string }) {
  const [sent, setSent] = useState(false);
  if (sent) return <Txt v="label" c="accent">{tr('Envoyé à {0}', name)}</Txt>;
  return (
    <Row style={{ flexWrap: 'wrap' }}>
      {CHEERS.filter((x) => x.value !== 'encore').map((x) => (
        <Chip key={x.value} label={x.label} on={false} onPress={async () => { if (await attempt(() => sendCheer(to, x.value))) setSent(true); }} />
      ))}
    </Row>
  );
}

