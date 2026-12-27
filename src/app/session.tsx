import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getExercise } from '@/data/catalog';
import { clock, dateLabel, dayKey, kg, num, parseNum, plural, volumeLabel } from '@/lib/format';
import { askPermission, syncRestAlert } from '@/lib/notify';
import { findGhost, GHOSTS, race, type Ghost, type Unit } from '@/lib/ghost';
import type { SetEntry, WorkoutExercise } from '@/lib/types';
import { isEndurance, parseMinutes, setText, sideMeasure } from '@/lib/measures';
import { doneSetCount, lastPerformance, workoutVolume, workSets } from '@/lib/workout';
import { usePremium } from '@/lib/premium';
import {
  addSet, adjustRest, discardActive, finishActive, getState, moveExercise, removeExercise, removeSet, renameActive,
  setGhost, setRestSec, stopRest, toggleMode, toggleSet, toggleStopwatch, updateSet, useStore,
} from '@/store/store';
import { BarLoad } from '@/ui/barbell';
import { ExerciseThumb } from '@/ui/exercise-visual';
import { confirm, notice } from '@/ui/dialogs';
import { useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, Empty, IconButton, Meter, Page, Row, Txt } from '@/ui/kit';
import { FONT, MAX_WIDTH, useColors } from '@/ui/theme';

const buzz = (kind: 'set' | 'rest' | 'error') => {
  if (Platform.OS === 'web') return;
  if (kind === 'set') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  else
    void Haptics.notificationAsync(
      kind === 'rest' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
    );
};

/** Champ numérique qui garde la saisie telle quelle (« 82, ») tant qu'elle est en cours. */
function NumInput({
  value, onChange, label, integer, minutes,
}: { value: number | null; onChange: (n: number | null) => void; label: string; integer?: boolean; minutes?: boolean }) {
  const c = useColors();
  const shown = value === null ? '' : minutes ? clock(value) : num(value);
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <TextInput
      accessibilityLabel={label} selectTextOnFocus maxLength={minutes ? 8 : 6} maxFontSizeMultiplier={1.4}
      keyboardType={integer ? 'number-pad' : 'decimal-pad'} placeholder="–" placeholderTextColor={c.muted}
      value={draft ?? shown}
      onFocus={() => setDraft(value !== null && minutes ? num(value / 60) : shown)}
      onBlur={() => setDraft(null)}
      onChangeText={(t) => {
        setDraft(t);
        const n = minutes ? parseMinutes(t) : parseNum(t);
        onChange(n !== null && integer ? Math.round(n) : n);
      }}
      style={{
        flex: 1, minWidth: 0, height: 48, borderRadius: 6, textAlign: 'center', fontSize: 25, fontFamily: FONT.display,
        backgroundColor: c.sunken, color: c.text,
      }}
    />
  );
}

function SetRow({ ex, set, index }: { ex: WorkoutExercise; set: SetEntry; index: number }) {
  const c = useColors();
  const watch = useStore((s) => s.active?.stopwatch);
  const running = watch?.setId === set.id;
  const now = useNow(running ? 250 : 60000);
  const time = ex.mode === 'time';
  const long = time && isEndurance(ex.exerciseId);
  const side = sideMeasure(ex.exerciseId, ex.mode);
  const name = set.kind === 'warmup' ? 'É' : String(index);

  const toggle = () => {
    if (running) toggleStopwatch(ex.id, set.id);
    const r = toggleSet(ex.id, set.id);
    if (r.ok) return buzz('set');
    buzz('error');
    notice(time ? 'Durée manquante' : 'Répétitions manquantes', 'Renseigne la série avant de la valider.');
  };

  return (
    <Row style={{ gap: 6, borderRadius: 6, marginHorizontal: -8, paddingHorizontal: 8, paddingVertical: 4, backgroundColor: set.done ? c.doneSoft : undefined }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${set.kind === 'warmup' ? 'Échauffement' : `Série ${index}`}. Toucher pour changer le type`}
        onPress={() => updateSet(ex.id, set.id, { kind: set.kind === 'warmup' ? 'work' : 'warmup' })}
        style={{ width: 30, height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <Txt v="strong" c="muted">{name}</Txt>
      </Pressable>
      {side === 'kg' ? (
        <NumInput label={`Poids série ${index}`} value={set.kg} onChange={(v) => updateSet(ex.id, set.id, { kg: v })} />
      ) : side ? (
        <NumInput label={`${side.label} série ${index}`} value={set.setting ?? null} onChange={(v) => updateSet(ex.id, set.id, { setting: v })} />
      ) : null}
      {time ? (
        running ? (
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Txt v="heading" c="accent">{clock((now - watch.startedAt) / 1000)}</Txt>
          </View>
        ) : (
          <NumInput
            integer={!long} minutes={long} label={`${long ? 'Minutes' : 'Secondes'} série ${index}`} value={set.seconds}
            onChange={(v) => updateSet(ex.id, set.id, { seconds: v })}
          />
        )
      ) : (
        <NumInput
          integer label={`Répétitions série ${index}`} value={set.reps}
          onChange={(v) => updateSet(ex.id, set.id, { reps: v })}
        />
      )}
      {time ? (
        <IconButton
          icon={running ? 'stop' : 'play'} color={c.text}
          label={running ? 'Arrêter le chronomètre' : 'Lancer le chronomètre'}
          onPress={() => toggleStopwatch(ex.id, set.id)}
        />
      ) : null}
      <Pressable
        accessibilityRole="checkbox" accessibilityState={{ checked: set.done }} accessibilityLabel={`Valider la série ${index}`}
        onPress={toggle}
        style={{
          width: 48, height: 48, borderRadius: 6, alignItems: 'center', justifyContent: 'center',
          backgroundColor: set.done ? c.accent : undefined, borderWidth: set.done ? 0 : 1, borderColor: c.bar,
        }}>
        <Icon name="check" size={22} color={set.done ? c.onAccent : c.muted} />
      </Pressable>
      <IconButton icon="close" size={16} label={`Supprimer la série ${index}`} onPress={() => removeSet(ex.id, set.id)} />
    </Row>
  );
}

const amount = (n: number, unit: Unit) =>
  unit === 'kg' ? kg(Math.round(n)) : unit === 'reps' ? plural(n, 'répétition') : clock(n);

/** Comparaison en direct avec une séance passée, à nombre de séries égal. */
function GhostPanel({ ex, ghost }: { ex: WorkoutExercise; ghost: Ghost }) {
  const c = useColors();
  const done = workSets(ex);
  const next = ex.sets.find((x) => !x.done && x.kind === 'work');
  const r = race(done, next, ghost, ex.mode);
  const top = Math.max(r.mine, r.ghostTotal, 1);
  const theirs = ghost.sets[done.length];
  const show = (s: SetEntry) => setText(ex.exerciseId, ex.mode, s);
  return (
    <View style={{ gap: 8, backgroundColor: c.sunken, borderRadius: 6, padding: 12 }}>
      <Txt v="strong">
        {!done.length ? `Ton fantôme du ${dateLabel(ghost.at)}`
          : r.lead > 0 ? `Tu as ${amount(r.lead, r.unit)} d’avance`
          : r.lead < 0 ? `Il a ${amount(-r.lead, r.unit)} d’avance` : 'Vous êtes à égalité'}
      </Txt>
      <Meter ratio={r.mine / top} color={c.goldFill} label="Toi aujourd’hui" />
      <Meter ratio={r.ghost / top} color={c.bar} label="Ton fantôme" />
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="small">Toi : {amount(r.mine, r.unit)}</Txt>
        <Txt v="small" c="muted">Fantôme : {amount(r.ghost, r.unit)}</Txt>
      </Row>
      <Txt v="small" c="muted">
        {theirs ? `Sa série ${done.length + 1} : ${show(theirs)}. ` : done.length ? `Il a fini à ${amount(r.ghostTotal, r.unit)}. ` : ''}
        {next && r.need ? `Il te faut ${r.unit === 'seconds' ? clock(r.need) : plural(r.need, 'répétition')}${r.unit === 'kg' && next.kg ? ` à ${kg(next.kg)}` : ''} pour passer devant.` : ''}
      </Txt>
    </View>
  );
}

function ExerciseCard({ ex, first, last }: { ex: WorkoutExercise; first: boolean; last: boolean }) {
  const c = useColors();
  const workouts = useStore((s) => s.workouts);
  const barKg = useStore((s) => s.settings.barKg);
  const pick = useStore((s) => s.active?.ghost ?? null);
  const startedAt = useStore((s) => s.active?.startedAt ?? 0);
  const ghost = pick && findGhost(workouts, ex.exerciseId, ex.mode, pick, startedAt);
  const [open, setOpen] = useState(false);
  const info = getExercise(ex.exerciseId);
  const prev = lastPerformance(workouts, ex.exerciseId);
  const next = ex.sets.find((x) => !x.done) ?? ex.sets.at(-1);
  const barbell = info?.equipment === 'barre' && next?.kg;
  const side = sideMeasure(ex.exerciseId, ex.mode);
  const long = isEndurance(ex.exerciseId);
  let n = 0;

  return (
    <Card>
      <Row>
        <Pressable
          accessibilityRole="link" accessibilityHint="Ouvre les explications"
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
          onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: ex.exerciseId } })}>
          <ExerciseThumb exercise={info} />
          <View style={{ flex: 1 }}>
            <Txt v="heading">{info?.name ?? 'Exercice'}</Txt>
            <Txt v="small" c="muted">
              {prev
                ? `Dernière fois : ${prev
                    .map((x) =>
                      x.seconds !== null && ex.mode === 'time'
                        ? setText(ex.exerciseId, 'time', x)
                        : x.kg ? `${num(x.kg)} × ${x.reps}` : String(x.reps ?? '–'))
                    .join(long ? ' ; ' : ', ')}`
                : 'Première fois'}
            </Txt>
          </View>
        </Pressable>
        <IconButton icon="more" label="Options de l’exercice" onPress={() => setOpen(!open)} />
      </Row>

      {open ? (
        <View style={{ gap: 8, backgroundColor: c.sunken, borderRadius: 6, padding: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt>Repos : {ex.restSec ? clock(ex.restSec) : 'aucun'}</Txt>
            <Row style={{ gap: 6 }}>
              <Button kind="plain" label="−15 s" style={{ minHeight: 42, paddingVertical: 6 }} onPress={() => setRestSec(ex.id, ex.restSec - 15)} />
              <Button kind="plain" label="+15 s" style={{ minHeight: 42, paddingVertical: 6 }} onPress={() => setRestSec(ex.id, ex.restSec + 15)} />
            </Row>
          </Row>
          <Row style={{ flexWrap: 'wrap' }}>
            {first ? null : <IconButton icon="up" label="Monter l’exercice" onPress={() => moveExercise(ex.id, -1)} />}
            {last ? null : <IconButton icon="down" label="Descendre l’exercice" onPress={() => moveExercise(ex.id, 1)} />}
            {long ? null : (
              <Button
                kind="plain" style={{ minHeight: 42, paddingVertical: 6 }}
                label={ex.mode === 'reps' ? 'Mesurer en temps' : 'Compter en répétitions'} onPress={() => toggleMode(ex.id)}
              />
            )}
            <Button
              kind="danger" icon="trash" label="Retirer" style={{ minHeight: 42, paddingVertical: 6 }}
              onPress={async () => {
                const done = ex.sets.some((x) => x.done);
                if (!done || (await confirm('Retirer cet exercice ?', 'Ses séries validées seront perdues.', 'Retirer')))
                  removeExercise(ex.id);
              }}
            />
          </Row>
        </View>
      ) : null}

      {ghost ? <GhostPanel ex={ex} ghost={ghost} /> : null}
      {pick && !ghost ? (
        <Txt v="small" c="muted">{pick === 'avant' ? 'Pas encore de séance assez ancienne pour cet exercice.' : 'Pas encore de fantôme pour cet exercice.'}</Txt>
      ) : null}

      {barbell ? <BarLoad totalKg={barbell} barKg={barKg} /> : null}

      <Row style={{ gap: 6 }}>
        <Txt v="small" c="muted" style={{ width: 30, textAlign: 'center' }}>N°</Txt>
        {side ? <Txt v="small" c="muted" style={{ flex: 1, textAlign: 'center' }}>{side === 'kg' ? 'kg' : side.label}</Txt> : null}
        <Txt v="small" c="muted" style={{ flex: 1, textAlign: 'center' }}>{ex.mode === 'reps' ? 'Répétitions' : long ? 'Minutes' : 'Secondes'}</Txt>
        <View style={{ width: ex.mode === 'time' ? 140 : 94 }} />
      </Row>
      {ex.sets.map((x) => (
        <SetRow key={x.id} ex={ex} set={x} index={x.kind === 'work' ? ++n : n} />
      ))}
      <Button kind="plain" icon="plus" label="Ajouter une série" onPress={() => addSet(ex.id)} />
    </Card>
  );
}

function RestBar() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  const rest = useStore((s) => s.active?.rest);
  const now = useNow(250);
  const left = rest ? Math.ceil((rest.endsAt - now) / 1000) : 0;
  const over = !!rest && left <= 0;

  useEffect(() => {
    if (!over) return;
    buzz('rest');
    stopRest();
  }, [over]);

  if (!rest || over) return null;
  return (
    <View style={{ backgroundColor: c.sunken, paddingBottom: bottom }}>
      <View style={{ padding: 14, gap: 10, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
        <Meter ratio={left / rest.totalSec} color={c.accent} label="Repos restant" />
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Txt v="small" c="muted">Repos</Txt>
            <Txt v="hero" style={{ fontSize: 44, lineHeight: 46 }}>{clock(left)}</Txt>
          </View>
          <Row style={{ gap: 6 }}>
            <Button kind="plain" label="−15" style={{ backgroundColor: c.line }} onPress={() => adjustRest(-15)} />
            <Button kind="plain" label="+15" style={{ backgroundColor: c.line }} onPress={() => adjustRest(15)} />
            <Button label="Passer" onPress={stopRest} />
          </Row>
        </Row>
      </View>
    </View>
  );
}

function Elapsed({ from }: { from: number }) {
  return <Txt v="hero">{clock((useNow() - from) / 1000)}</Txt>;
}

export default function Session() {
  const { locked } = usePremium();
  const c = useColors();
  const active = useStore((s) => s.active);
  const workouts = useStore((s) => s.workouts);
  const checked = useStore((s) => s.checks).some((x) => active && x.date === dayKey(active.startedAt));
  const hasPast = !!active?.exercises.some((e) => lastPerformance(workouts, e.exerciseId));
  const endsAt = active?.rest?.endsAt ?? null;

  useEffect(() => {
    if (getState().active) void askPermission().catch(() => {});
    else router.replace('/'); // Ouverture directe de l'écran sans séance en cours.
  }, []);
  // Écran allumé pendant la séance. Un refus du système n'a pas à interrompre l'entraînement.
  useEffect(() => {
    const on = activateKeepAwakeAsync('seance').catch(() => {});
    return () => void on.then(() => deactivateKeepAwake('seance')).catch(() => {});
  }, []);
  // Le repos en cours est aussi confié au système, pour sonner téléphone verrouillé.
  useEffect(() => syncRestAlert(endsAt), [endsAt]);

  if (!active) return null;

  const left = active.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
  const finish = async () => {
    if (!doneSetCount(active)) return notice('Aucune série validée', 'Coche au moins une série avant de terminer.');
    if (left && !(await confirm('Terminer la séance ?', `${plural(left, 'série non validée', 'séries non validées')} ne seront pas gardées.`, 'Terminer')))
      return;
    const id = finishActive();
    if (id) router.replace({ pathname: '/workout/[id]', params: { id, fresh: '1' } });
  };
  const drop = async () => {
    if (!(await confirm('Abandonner la séance ?', 'Rien ne sera enregistré.', 'Abandonner'))) return;
    discardActive();
    router.dismissTo('/');
  };

  return (
    <Page footer={<RestBar />}>
      <View style={{ gap: 4 }}>
        <TextInput
          accessibilityLabel="Nom de la séance" value={active.title} onChangeText={renameActive} maxLength={60}
          style={{ fontSize: 17, fontFamily: FONT.strong, color: c.text, padding: 0, minHeight: 30 }}
        />
        <Row style={{ justifyContent: 'space-between' }}>
          <Elapsed from={active.startedAt} />
          <View style={{ alignItems: 'flex-end' }}>
            <Txt v="strong">{plural(doneSetCount(active), 'série')}</Txt>
            <Txt c="muted">{workoutVolume(active) ? volumeLabel(workoutVolume(active)) : kg(0)}</Txt>
          </View>
        </Row>
      </View>

      {active.exercises.length && !doneSetCount(active) && !checked && !locked ? (
        <Button kind="plain" icon="heart" label="Adapter la séance à ma forme" onPress={() => router.push('/check')} />
      ) : null}
      {hasPast ? (
        <Card>
          <Txt v="strong">Comparer avec une séance passée</Txt>
          <Row style={{ flexWrap: 'wrap' }}>
            {GHOSTS.map((g) => (
              <Chip key={g.value} label={g.label} on={active.ghost === g.value} onPress={() => setGhost(active.ghost === g.value ? null : g.value)} />
            ))}
          </Row>
        </Card>
      ) : null}

      {active.exercises.length ? (
        active.exercises.map((e, i) => (
          <ExerciseCard key={e.id} ex={e} first={i === 0} last={i === active.exercises.length - 1} />
        ))
      ) : (
        <Empty title="Aucun exercice" text="Choisis tes exercices. Tu pourras en ajouter pendant la séance." />
      )}

      <Button
        icon="plus" label="Ajouter des exercices" kind={active.exercises.length ? 'plain' : 'primary'}
        onPress={() => router.push('/pick')}
      />
      {active.exercises.length ? <Button label="Terminer la séance" icon="check" onPress={finish} /> : null}
      <Button kind="danger" label="Abandonner" onPress={drop} />
    </Page>
  );
}
