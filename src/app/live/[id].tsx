import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { exerciseName } from '@/data/catalog';
import { tr } from '@/i18n';
import { errorText } from '@/lib/community';
import { clock, num } from '@/lib/format';
import { syncRestAlert } from '@/lib/notify';
import { CHEERS, cheerText, endLive, fetchLives, restTogether, syncLive, type CheerKind, type Live } from '@/lib/together';
import type { ActiveWorkout, SetEntry, WorkoutExercise } from '@/lib/types';
import { getState, startEmpty, stopRest, toggleSet, useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { confirm, notice } from '@/ui/dialogs';
import { useLoad, useNow } from '@/ui/hooks';
import { Button, Card, Chip, Empty, GlossCard, Loading, Meter, Page, Row, Txt } from '@/ui/kit';
import { LATE_MS, prepareRing, ring, wasAway } from '@/ui/rest-end';
import { attempt, Avatar, WithAccount } from '@/ui/social';

const EVERY = 2500;

const setText = (s: SetEntry | undefined, e: WorkoutExercise) =>
  !s ? '' : e.mode === 'time' ? clock(s.seconds ?? 0) : s.kg ? tr('{0} kg × {1}', num(s.kg), s.reps ?? 0) : tr('{0} rep', s.reps ?? 0);

/** Où j'en suis : la prochaine série à faire, et la dernière faite. */
function here(a: ActiveWorkout | null) {
  const current = a?.exercises.find((e) => e.sets.some((s) => !s.done)) ?? a?.exercises.at(-1);
  const next = current?.sets.find((s) => !s.done);
  // La série validée la plus récente se trouve juste avant la prochaine à faire.
  const all = a?.exercises.flatMap((e) => e.sets.filter((s) => s.done).map((s) => ({ s, e }))) ?? [];
  const last = all.at(-1);
  return {
    current, next,
    state: {
      exercise_id: current?.exerciseId ?? '', last_set: last ? setText(last.s, last.e).replace(/\u202f/g, ' ') : '',
      sets_done: current?.sets.filter((s) => s.done).length ?? 0, sets_total: current?.sets.length ?? 0,
    },
  };
}

export default function LiveScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Page><WithAccount>{(me) => <LiveView id={id} me={me} />}</WithAccount></Page>;
}

function LiveView({ id, me }: { id: string; me: string }) {
  const active = useStore((s) => s.active);
  const now = useNow(250);
  const { data: lives } = useLoad(fetchLives, id);
  const [live, setLive] = useState<Live | null>(null);
  const [offset, setOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0);

  const sync = useCallback(async (message: CheerKind | null = null) => {
    const mine = ++turn.current;
    const sent = Date.now();
    try {
      const next = await syncLive(id, here(getState().active).state, message);
      if (mine < turn.current) return; // Une réponse plus récente est en route.
      // Heure du serveur, corrigée de la moitié de l'aller-retour : les deux chronos tombent ensemble.
      setOffset(Date.parse(next.now) + (Date.now() - sent) / 2 - Date.now());
      setLive(next);
      setError(null);
    } catch (e) {
      if (mine === turn.current) setError(errorText(e));
    }
  }, [id]);

  const ended = live?.status === 'ended';
  const open = live?.status === 'open';

  // Une série validée ici ou dans l'écran de séance lance le repos commun. S'il court déjà, on ne le relance pas.
  const done = active?.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0) ?? 0;
  const counted = useRef(done);
  const restUntil = useRef(0);
  useEffect(() => {
    const more = done > counted.current;
    counted.current = done;
    if (!more || !open) return;
    const seconds = here(getState().active).current?.restSec || 90;
    void attempt(async () => {
      if (Date.now() > restUntil.current) await restTogether(id, seconds);
      await sync();
    });
  }, [done, open, id, sync]);
  useEffect(() => {
    if (ended) return;
    let stop = false;
    let t: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await sync();
      if (!stop) t = setTimeout(loop, EVERY);
    };
    void loop();
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [sync, ended]);
  useEffect(() => {
    const on = activateKeepAwakeAsync('deux').catch(() => {});
    return () => void on.then(() => deactivateKeepAwake('deux')).catch(() => {});
  }, []);

  const endsAt = live?.rest_ends_at ? Date.parse(live.rest_ends_at) - offset : null;
  const left = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
  const resting = left > 0 && !ended;
  useEffect(() => {
    restUntil.current = endsAt ?? 0;
    syncRestAlert(endsAt && !ended ? endsAt : null, `/live/${id}`);
  }, [endsAt, ended, id]);
  // Fin prévue du repos en cours. Rien ne sonne si on le passe soi-même.
  const planned = useRef(0);
  const skipped = useRef(false);
  useEffect(() => {
    if (resting) {
      planned.current = endsAt ?? 0;
      return prepareRing();
    }
    if (planned.current && !skipped.current && Date.now() - planned.current < LATE_MS && !wasAway(planned.current)) ring();
    planned.current = 0;
    skipped.current = false;
  }, [resting, endsAt]);

  if (!live) return error ? <Empty title={tr('Séance indisponible')} text={error} /> : <Loading />;
  const session = lives?.find((l) => l.id === id);
  const other = session && (session.host.id === me ? session.guest : session.host);
  const name = other?.display_name ?? tr('Ton ami');
  const theirs = live.states.find((s) => s.user_id !== me);
  const { current, next, state } = here(active);
  const fresh = theirs?.message && theirs.message_at && Date.parse(live.now) - Date.parse(theirs.message_at) < 60000 ? theirs.message : null;

  const finishSet = () => {
    if (!current || !next) return router.push('/session');
    const r = toggleSet(current.id, next.id);
    if (!r.ok) {
      notice(tr('Série à compléter'), tr('Renseigne-la dans ta séance, puis reviens ici.'));
      return router.push('/session');
    }
    stopRest(); // Le repos partagé remplace celui de la séance.
  };

  const skip = async () => {
    skipped.current = true;
    if (!(await attempt(async () => { await restTogether(id, 0); await sync(); }))) skipped.current = false;
  };

  return (
    <>
      <Txt v="title">{tr('Séance avec {0}', name)}</Txt>
      <GlossCard>
        <Txt v="strong" c="onGlossMuted" style={{ textAlign: 'center' }}>
          {ended ? tr('Séance terminée') : live.status === 'invited' ? tr('On attend {0}', name) : resting ? tr('Repos ensemble') : tr('C’est parti')}
        </Txt>
        <Txt v="hero" c="onGloss" style={{ textAlign: 'center', fontSize: 72, lineHeight: 80 }}>{resting ? clock(left) : ended ? tr('Bravo') : 'Go'}</Txt>
        <Txt c="onGlossMuted" style={{ textAlign: 'center' }}>
          {live.status === 'invited' ? tr('L’invitation l’attend dans Communauté, onglet Ensemble.') : resting ? tr('Vous repartez en même temps') : tr('Le premier qui finit sa série lance le repos')}
        </Txt>
      </GlossCard>
      {error ? <Txt v="small" c="danger">{tr('{0} Je réessaie toutes les quelques secondes.', error)}</Txt> : null}
      <Row style={{ alignItems: 'stretch' }}>
        {[
          { key: 'moi', who: tr('Toi'), s: state, person: { id: me, username: '', display_name: tr('Toi') } },
          { key: 'autre', who: name, s: theirs, person: other ?? { id: '', username: '', display_name: name } },
        ].map((x) => (
          <Card key={x.key} style={{ flex: 1, gap: 8 }}>
            <Row>
              <Avatar person={x.person} size={34} />
              <Txt v="strong" style={{ flex: 1 }} numberOfLines={1}>{x.who}</Txt>
            </Row>
            <Txt v="heading">{x.s?.last_set || tr('Au départ')}</Txt>
            <Txt v="small" c="muted" numberOfLines={2}>{x.s?.exercise_id ? exerciseName(x.s.exercise_id) : tr('Pas encore d’exercice')}</Txt>
            {x.s?.sets_total ? <Meter ratio={x.s.sets_done / x.s.sets_total} label={tr('{0} séries sur {1}', x.s.sets_done, x.s.sets_total)} /> : null}
          </Card>
        ))}
      </Row>
      {fresh ? <Info icon="heart" title={tr('{0} : {1}', name, cheerText(fresh))} /> : null}
      {ended ? (
        <Button label={tr('Retrouver ma séance')} onPress={() => router.replace(active ? '/session' : '/')} />
      ) : (
        <>
          {active ? (
            <Button
              label={next ? tr('Ma série est faite') : active.exercises.length ? tr('Toutes tes séries sont faites') : tr('Choisir mes exercices')}
              onPress={next ? finishSet : () => router.push('/session')}
            />
          ) : (
            <Button label={tr('Démarrer ma séance')} onPress={() => { startEmpty(); router.push('/session'); }} />
          )}
          <Row style={{ flexWrap: 'wrap' }}>
            {CHEERS.filter((x) => x.value !== 'ensemble').map((x) => <Chip key={x.value} label={x.label} on={false} onPress={() => sync(x.value)} />)}
          </Row>
          {resting ? <Button kind="plain" label={tr('Reprendre sans attendre')} onPress={skip} /> : null}
          {active ? <Button kind="plain" label={tr('Voir ma séance en détail')} onPress={() => router.push('/session')} /> : null}
          <Button
            kind="danger" label={tr('Terminer la séance à deux')}
            onPress={async () => {
              if ((await confirm(tr('Terminer à deux ?'), tr('Ta propre séance continue, tu pourras la finir et l’enregistrer.'), tr('Terminer'))) && (await attempt(() => endLive(id)))) await sync();
            }}
          />
        </>
      )}
    </>
  );
}
