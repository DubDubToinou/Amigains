import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { tr } from '@/i18n';
import { percent, plural } from '@/lib/format';
import { pushRopeProgress, ropeProgress } from '@/lib/rope-goal';
import {
  climb, createRope, fetchRopes, inviteToRope, joinRope, leaveRope, updateRope, type Rope, type RopeMember,
} from '@/lib/together';
import { getState, setRopeGoal, useStore } from '@/store/store';
import { Figure, Info } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { useLoad } from '@/ui/hooks';
import { Button, Card, Chip, Field, GlossCard, Loading, Meter, Page, Row, Txt } from '@/ui/kit';
import { ropeLabel } from '@/ui/labels';
import { attempt, Avatar, SafetyMenu, WithAccount } from '@/ui/social';
import { CheerRow, Failed, FriendPicker } from '@/ui/together';

export default function RopeScreen() {
  return <Page><WithAccount>{(me) => <RopeView me={me} />}</WithAccount></Page>;
}

function RopeView({ me }: { me: string }) {
  const { data, error, reload } = useLoad(async () => {
    await pushRopeProgress().catch(() => {});
    return fetchRopes(me);
  }, me);
  const [name, setName] = useState('');
  if (!data) return error ? <Failed text={error} retry={reload} /> : <Loading />;
  const mine = data.find((r) => r.joined);
  const invites = data.filter((r) => !r.joined);
  if (mine) return <MyRope rope={mine} me={me} reload={reload} />;
  return (
    <>
      <Txt v="title">{tr('La cordée')}</Txt>
      <Txt c="muted">{tr('De trois à cinq amis, chacun avec son objectif. Le groupe grimpe selon les progrès de chacun, donc un débutant compte autant qu’un champion.')}</Txt>
      {invites.map((r) => (
        <Card key={r.id}>
          <Txt v="heading">{tr('{0} t’invite', r.name)}</Txt>
          <Txt c="muted">{tr('Avec {0}.', r.members.filter((m) => m.joined).map((m) => m.person.display_name).join(', '))}</Txt>
          <GoalForm action={tr('Rejoindre')} onDone={async (label, goal) => {
            if (!(await attempt(() => joinRope(r.id, label)))) return;
            setRopeGoal(goal);
            await reload();
          }} />
          <Button kind="plain" label={tr('Refuser')} onPress={async () => { if (await attempt(() => leaveRope(r.id, me))) await reload(); }} />
        </Card>
      ))}
      <Card>
        <Txt v="heading">{tr('Former une cordée')}</Txt>
        <Field label={tr('Son nom')} placeholder={tr('La cordée du lundi')} value={name} onChangeText={setName} maxLength={40} />
        <GoalForm action={tr('Créer la cordée')} onDone={async (label, goal) => {
          if (name.trim().length < 2) return notice(tr('Nom manquant'), tr('Donne un nom à ta cordée.'));
          if (!(await attempt(() => createRope(name, label)))) return;
          setRopeGoal(goal);
          await reload();
        }} />
      </Card>
    </>
  );
}

/** Choix de l'objectif montré. La phrase est modifiable : on voit exactement ce que les autres liront. */
function GoalForm({ action, onDone }: { action: string; onDone: (label: string, goal: string) => Promise<unknown> }) {
  const goals = useStore((s) => s.goals);
  const target = useStore((s) => s.settings.weeklyTarget);
  const options = [{ id: 'semaine', label: tr('{0} par semaine', plural(target, 'séance')) }, ...goals.map((g) => ({ id: g.id, label: ropeLabel(g) }))];
  const [picked, setPicked] = useState(options[0].id);
  const [label, setLabel] = useState(options[0].label);
  const [busy, setBusy] = useState(false);
  const send = async () => {
    // Un objectif de poids renseigne sur le corps : il ne part qu'avec un accord exprès.
    if (goals.some((g) => g.id === picked && g.type === 'bodyweight') && !(await confirm(
      tr('Partager cet objectif de poids ?'),
      tr('Ta phrase et ton pourcentage d’avancée seront enregistrés en ligne et vus par ta cordée. Le pourcentage peut donner une indication sur ton corps. Ton poids n’est pas envoyé. Tu peux changer d’objectif ou quitter la cordée à tout moment.'),
      tr('J’accepte'),
    ))) return;
    setBusy(true);
    await onDone(label, picked);
    setBusy(false);
  };
  return (
    <>
      <Txt v="label">{tr('Mon objectif dans la cordée')}</Txt>
      <Row style={{ flexWrap: 'wrap' }}>
        {options.map((o) => <Chip key={o.id} label={o.label} on={o.id === picked} onPress={() => { setPicked(o.id); setLabel(o.label.slice(0, 60)); }} />)}
      </Row>
      <Field label={tr('Ce que les autres liront')} value={label} onChangeText={setLabel} maxLength={60} hint={tr('Seuls cette phrase et ton pourcentage d’avancée sont envoyés. Ni ton poids, ni tes charges.')} />
      <Button label={action} busy={busy} onPress={send} />
    </>
  );
}

const COLORS = ['#2BD98A', '#F2C230', '#6FDCE3', '#FF9A4D', '#C9A6FF'];
/** Points du sentier, du pied au sommet. */
const TRAIL = [[20, 160], [74, 112], [112, 130], [206, 18]] as const;

function Mountain({ pct }: { pct: number }) {
  const legs = TRAIL.slice(1).map((p, i) => ({ from: TRAIL[i], to: p, len: Math.hypot(p[0] - TRAIL[i][0], p[1] - TRAIL[i][1]) }));
  let left = (legs.reduce((n, l) => n + l.len, 0) * Math.min(100, Math.max(0, pct))) / 100;
  let [x, y]: [number, number] = [TRAIL[0][0], TRAIL[0][1]];
  let done = `M${x} ${y}`;
  for (const l of legs) {
    const r = Math.min(1, left / l.len);
    [x, y] = [l.from[0] + (l.to[0] - l.from[0]) * r, l.from[1] + (l.to[1] - l.from[1]) * r];
    done += `L${x.toFixed(1)} ${y.toFixed(1)}`;
    left -= l.len;
    if (left <= 0) break;
  }
  return (
    <View accessible accessibilityLabel={tr('Montagne, la cordée est à {0} % de la montée', pct)}>
      <Svg viewBox="0 0 326 170" style={{ width: '100%', aspectRatio: 326 / 170 }}>
        <Path d="M0 168L70 96L108 122L206 14L326 168Z" fill="#04391F" />
        <Path d="M206 14L182 41L200 50L212 42L232 47Z" fill="#FFFFFF" />
        <Path d={`M${TRAIL.map((p) => p.join(' ')).join('L')}`} stroke="#CBEBDA" strokeWidth={3} strokeDasharray="2 8" strokeLinecap="round" fill="none" />
        <Path d={done} stroke="#F2C230" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx={x} cy={y} r={9} fill="#F2C230" stroke="#FFFFFF" strokeWidth={3} />
      </Svg>
    </View>
  );
}

function MyRope({ rope, me, reload }: { rope: Rope; me: string; reload: () => Promise<void> }) {
  const ropeGoal = useStore((s) => s.ropeGoal);
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [menu, setMenu] = useState(false);
  const on = rope.members.filter((m) => m.joined).sort((a, b) => Number(b.person.id === me) - Number(a.person.id === me));
  const waiting = rope.members.filter((m) => !m.joined);
  const { pct, camp } = climb(rope.members);
  const others = on.filter((m) => m.person.id !== me);
  const last = others.reduce<RopeMember | null>((a, m) => (!a || m.progress < a.progress ? m : a), null);

  return (
    <>
      <Txt v="title">{rope.name}</Txt>
      <Txt c="muted">{tr('{0}, un seul sommet', plural(on.length, 'objectif différent', 'objectifs différents'))}</Txt>
      <GlossCard>
        <Mountain pct={pct} />
        <Row>
          <Figure gloss value={percent(pct)} label={tr('de la montée')} />
          <Figure gloss value={pct >= 100 ? tr('Sommet') : camp ? tr('Camp {0}', camp) : tr('Départ')} label={pct >= 100 ? tr('atteint ensemble') : tr('prochain palier à {0} %', (camp + 1) * 20)} />
        </Row>
      </GlossCard>
      <Card>
        {on.map((m, i) => (
          <View key={m.person.id} style={{ gap: 8 }}>
            <Row>
              <Avatar person={m.person} />
              <View style={{ flex: 1 }}>
                <Txt v="strong">{m.person.id === me ? tr('Toi') : m.person.display_name}</Txt>
                <Txt v="small" c="muted">{m.goal || tr('Objectif personnel')}</Txt>
              </View>
              <Txt v="heading">{percent(m.progress)}</Txt>
            </Row>
            <Meter ratio={m.progress / 100} color={COLORS[i]} label={m.person.display_name} />
          </View>
        ))}
        {waiting.length ? <Txt v="small" c="muted">{tr('Invitation envoyée : {0}.', waiting.map((m) => m.person.display_name).join(', '))}</Txt> : null}
      </Card>
      {on.length < 3 ? <Info icon="community" title={tr('Une cordée, c’est trois personnes ou plus')} text={tr('À cinq, elle est complète.')} /> : null}
      {last ? (
        <Info icon="heart" title={tr('Un signe pour {0} ?', last.person.display_name)} text={tr('Un mot d’encouragement aide tout le groupe à monter.')}>
          <CheerRow to={last.person.id} name={last.person.display_name} />
        </Info>
      ) : null}
      {rope.members.length < 5 ? (
        inviting ? (
          <FriendPicker
            me={me} value={null} title={tr('Qui inviter ?')} except={rope.members.map((m) => m.person.id)}
            onChange={async (p) => {
              if (!(await attempt(() => inviteToRope(rope.id, p.id)))) return;
              setInviting(false);
              await reload();
            }}
          />
        ) : <Button icon="plus" label={tr('Inviter un ami')} onPress={() => setInviting(true)} />
      ) : null}
      {editing || !ropeGoal ? (
        <Card>
          <GoalForm action={tr('Enregistrer')} onDone={async (label, goal) => {
            if (!(await attempt(() => updateRope(me, { goal: label.trim(), progress: ropeProgress(goal, getState(), Date.now()) })))) return;
            setRopeGoal(goal);
            setEditing(false);
            await reload();
          }} />
        </Card>
      ) : <Button kind="plain" label={tr('Changer mon objectif')} onPress={() => setEditing(true)} />}
      <Button
        kind="danger" label={tr('Quitter la cordée')}
        onPress={async () => {
          if (!(await confirm(tr('Quitter la cordée ?'), tr('Les autres continuent sans toi. Il faudra une nouvelle invitation pour revenir.'), tr('Quitter'), 'danger'))) return;
          if (!(await attempt(() => leaveRope(rope.id, me)))) return;
          setRopeGoal(null);
          await reload();
        }}
      />
      <Button kind="plain" label={tr('Signaler un nom ou un texte')} onPress={() => setMenu(!menu)} />
      {menu ? <SafetyMenu type="rope" id={rope.id} authorId={null} onHidden={reload} /> : null}
    </>
  );
}
