import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, Pressable, TextInput, View } from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getExercise } from '@/data/catalog';
import { savedName, tr } from '@/i18n';
import { clock, dateLabel, dayKey, kg, num, parseNum, plural, volumeLabel } from '@/lib/format';
import { doubtfulDuration } from '@/lib/duration';
import { askPermission, syncRestAlert } from '@/lib/notify';
import { findGhost, GHOSTS, race, type Ghost, type Unit } from '@/lib/ghost';
import type { SetEntry, WorkoutExercise } from '@/lib/types';
import { isEndurance, parseMinutes, setText, sideMeasure } from '@/lib/measures';
import { doneSetCount, lastPerformance, workoutVolume, workSets } from '@/lib/workout';
import { barMode } from '@/lib/plates';
import { usePremium } from '@/lib/premium';
import {
  addSet, adjustRest, discardActive, finishActive, getState, moveExercise, removeExercise, removeSet, renameActive,
  setGhost, setRestSec, stopRest, toggleMode, toggleSet, toggleStopwatch, updateSet, useStore,
} from '@/store/store';
import { BarLoad } from '@/ui/barbell';
import { DurationCheck } from '@/ui/duration-check';
import { ExerciseThumb } from '@/ui/exercise-visual';
import { confirm, notice } from '@/ui/dialogs';
import { useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, Empty, IconButton, Meter, Page, Row, Txt } from '@/ui/kit';
import { FONT, MAX_WIDTH, useColors } from '@/ui/theme';

const buzz = (kind: 'set' | 'error') => {
  if (Platform.OS === 'web') return;
  if (kind === 'set') void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  else void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
};

/** Champ numérique qui garde la saisie telle quelle (« 82, ») tant qu'elle est en cours. */
function NumInput({
  value, onChange, label, integer, minutes,
}: { value: number | null; onChange: (n: number | null) => void; label: string; integer?: boolean; minutes?: boolean }) {
  const c = useColors();
  const shown = value === null ? '' : minutes ? clock(value) : num(value);
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <TextInput
      // Sur Android, `selectTextOnFocus` sélectionne encore quand le champ change de taille, même d'un pixel. L'affichage
      // des disques peut le provoquer après le premier chiffre, que le suivant efface alors. On sélectionne donc nous-mêmes.
      ref={input} selectTextOnFocus={Platform.OS !== 'android' && shown !== ''}
      accessibilityLabel={label} maxLength={minutes ? 8 : 6} maxFontSizeMultiplier={1.4}
      keyboardType={integer ? 'number-pad' : 'decimal-pad'} placeholder="–" placeholderTextColor={c.muted}
      value={draft ?? shown}
      onFocus={() => {
        const text = value !== null && minutes ? num(value / 60) : shown;
        setDraft(text);
        if (Platform.OS === 'android' && text) input.current?.setSelection(0, text.length);
      }}
      onBlur={() => setDraft(null)}
      onChangeText={(t) => {
        setDraft(t);
        const n = minutes ? parseMinutes(t) : parseNum(t);
        onChange(n !== null && integer ? Math.round(n) : n);
      }}
      style={{
        flex: 1, minWidth: 0, height: 46, borderRadius: 10, textAlign: 'center', fontSize: 18, fontFamily: FONT.strong,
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
  const name = set.kind === 'warmup' ? tr('É') : String(index);

  const toggle = () => {
    if (running) toggleStopwatch(ex.id, set.id);
    const r = toggleSet(ex.id, set.id);
    if (r.ok) {
      if (!set.done) Keyboard.dismiss(); // Série validée : la saisie est finie. Elle est déjà enregistrée.
      return buzz('set');
    }
    buzz('error');
    notice(time ? tr('Durée manquante') : tr('Répétitions manquantes'), tr('Renseigne la série avant de la valider.'));
  };

  const remove = () => removeSet(ex.id, set.id);
  // Le lecteur d'écran supprime par le menu d'actions, sans faire le geste.
  const removable = {
    accessibilityActions: [{ name: 'delete', label: tr('Supprimer la série {0}', index) }],
    onAccessibilityAction: (e: { nativeEvent: { actionName: string } }) => { if (e.nativeEvent.actionName === 'delete') remove(); },
  };

  return (
    <Swipeable
      overshootRight={false} dragOffsetFromRight={-20} containerStyle={{ borderRadius: 10 }}
      renderRightActions={() => (
        // Caché derrière la ligne tant qu'elle n'a pas glissé : le lecteur d'écran passe par le menu d'actions.
        <Pressable
          accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
          accessibilityRole="button" accessibilityLabel={tr('Supprimer la série {0}', index)} onPress={remove}
          style={{ width: 104, alignItems: 'center', justifyContent: 'center', backgroundColor: c.danger }}>
          <Txt v="strong" style={{ color: c.surface }}>{tr('Supprimer')}</Txt>
        </Pressable>
      )}>
      <Row style={{ gap: 6, backgroundColor: set.done ? c.doneSoft : c.surface }}>
        <Pressable
          {...removable} accessibilityRole="button"
          accessibilityLabel={tr('{0}. Toucher pour changer le type', set.kind === 'warmup' ? tr('Échauffement') : tr('Série {0}', index))}
          onPress={() => updateSet(ex.id, set.id, { kind: set.kind === 'warmup' ? 'work' : 'warmup' })}
          style={{ width: 34, height: 46, alignItems: 'center', justifyContent: 'center' }}>
          <Txt v="heading" c={set.kind === 'warmup' ? 'muted' : 'text'}>{name}</Txt>
        </Pressable>
        {side === 'kg' ? (
          <NumInput label={tr('Poids série {0}', index)} value={set.kg} onChange={(v) => updateSet(ex.id, set.id, { kg: v })} />
        ) : side ? (
          <NumInput label={tr('{0} série {1}', side.label, index)} value={set.setting ?? null} onChange={(v) => updateSet(ex.id, set.id, { setting: v })} />
        ) : null}
        {time ? (
          running ? (
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Txt v="heading" c="accent">{clock((now - watch.startedAt) / 1000)}</Txt>
            </View>
          ) : (
            <NumInput
              integer={!long} minutes={long} label={tr('{0} série {1}', long ? tr('Minutes') : tr('Secondes'), index)} value={set.seconds}
              onChange={(v) => updateSet(ex.id, set.id, { seconds: v })}
            />
          )
        ) : (
          <NumInput
            integer label={tr('Répétitions série {0}', index)} value={set.reps}
            onChange={(v) => updateSet(ex.id, set.id, { reps: v })}
          />
        )}
        {time ? (
          <IconButton
            icon={running ? 'stop' : 'play'} color={c.text}
            label={running ? tr('Arrêter le chronomètre') : tr('Lancer le chronomètre')}
            onPress={() => toggleStopwatch(ex.id, set.id)}
          />
        ) : null}
        <Pressable
          {...removable} accessibilityRole="checkbox" accessibilityState={{ checked: set.done }} accessibilityLabel={tr('Valider la série {0}', index)}
          onPress={toggle}
          style={{
            width: 48, height: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
            backgroundColor: set.done ? c.accent : c.line,
          }}>
          <Icon name="check" size={22} color={set.done ? c.onAccent : c.muted} />
        </Pressable>
      </Row>
    </Swipeable>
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
    <View style={{ gap: 8, backgroundColor: c.sunken, borderRadius: 12, padding: 12 }}>
      <Txt v="strong">
        {!done.length ? tr('Ton fantôme du {0}', dateLabel(ghost.at))
          : r.lead > 0 ? tr('Tu as {0} d’avance', amount(r.lead, r.unit))
          : r.lead < 0 ? tr('Il a {0} d’avance', amount(-r.lead, r.unit)) : tr('Vous êtes à égalité')}
      </Txt>
      <Meter ratio={r.mine / top} color={c.goldFill} label={tr('Toi aujourd’hui')} />
      <Meter ratio={r.ghost / top} color={c.bar} label={tr('Ton fantôme')} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="small">{tr('Toi : {0}', amount(r.mine, r.unit))}</Txt>
        <Txt v="small" c="muted">{tr('Fantôme : {0}', amount(r.ghost, r.unit))}</Txt>
      </Row>
      <Txt v="small" c="muted">
        {theirs ? tr('Sa série {0} : {1}. ', done.length + 1, show(theirs)) : done.length ? tr('Il a fini à {0}. ', amount(r.ghostTotal, r.unit)) : ''}
        {next && r.need ? tr('Il te faut {0}{1} pour passer devant.', r.unit === 'seconds' ? clock(r.need) : plural(r.need, 'répétition'), r.unit === 'kg' && next.kg ? tr(' à {0}', kg(next.kg)) : '') : ''}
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
  const side = sideMeasure(ex.exerciseId, ex.mode);
  const bar = side === 'kg' ? barMode(info?.equipment, barKg) : null;
  const long = isEndurance(ex.exerciseId);
  let n = 0;

  return (
    <Card>
      <Row>
        <Pressable
          accessibilityRole="link" accessibilityHint={tr('Ouvre les explications')}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
          onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: ex.exerciseId } })}>
          <ExerciseThumb exercise={info} />
          <View style={{ flex: 1 }}>
            <Txt v="heading">{info?.name ?? tr('Exercice')}</Txt>
            <Txt v="small" c="muted">
              {prev
                ? tr('Dernière fois : {0}', prev
                    .map((x) =>
                      x.seconds !== null && ex.mode === 'time'
                        ? setText(ex.exerciseId, 'time', x)
                        : x.kg ? `${num(x.kg)} × ${x.reps}` : String(x.reps ?? '–'))
                    .join(long ? ' ; ' : ', '))
                : tr('Première fois')}
            </Txt>
            <Txt v="small" c="muted">{tr('Repos : {0}', ex.restSec ? clock(ex.restSec) : tr('aucun'))}</Txt>
          </View>
        </Pressable>
        <IconButton icon="more" label={tr('Options de l’exercice')} onPress={() => setOpen(!open)} />
      </Row>

      {open ? (
        <View style={{ gap: 8, backgroundColor: c.sunken, borderRadius: 12, padding: 12 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt>{tr('Repos : {0}', ex.restSec ? clock(ex.restSec) : tr('aucun'))}</Txt>
            <Row style={{ gap: 6 }}>
              <Button kind="plain" label={tr('−15 s')} style={{ minHeight: 42, paddingVertical: 6 }} onPress={() => setRestSec(ex.id, ex.restSec - 15)} />
              <Button kind="plain" label={tr('+15 s')} style={{ minHeight: 42, paddingVertical: 6 }} onPress={() => setRestSec(ex.id, ex.restSec + 15)} />
            </Row>
          </Row>
          <Row style={{ flexWrap: 'wrap' }}>
            {first ? null : <IconButton icon="up" label={tr('Monter l’exercice')} onPress={() => moveExercise(ex.id, -1)} />}
            {last ? null : <IconButton icon="down" label={tr('Descendre l’exercice')} onPress={() => moveExercise(ex.id, 1)} />}
            {long ? null : (
              <Button
                kind="plain" style={{ minHeight: 42, paddingVertical: 6 }}
                label={ex.mode === 'reps' ? tr('Mesurer en temps') : tr('Compter en répétitions')} onPress={() => toggleMode(ex.id)}
              />
            )}
            <Button
              kind="danger" icon="trash" label={tr('Retirer')} style={{ minHeight: 42, paddingVertical: 6 }}
              onPress={async () => {
                const done = ex.sets.some((x) => x.done);
                if (!done || (await confirm(tr('Retirer cet exercice ?'), tr('Ses séries validées seront perdues.'), tr('Retirer'), 'danger')))
                  removeExercise(ex.id);
              }}
            />
          </Row>
          <Txt v="small" c="muted">{tr('Pour supprimer une série, glisse sa ligne vers la gauche.')}</Txt>
        </View>
      ) : null}

      {ghost ? <GhostPanel ex={ex} ghost={ghost} /> : null}
      {pick && !ghost ? (
        <Txt v="small" c="muted">{pick === 'avant' ? tr('Pas encore de séance assez ancienne pour cet exercice.') : tr('Pas encore de fantôme pour cet exercice.')}</Txt>
      ) : null}

      {bar && next?.kg ? <BarLoad totalKg={next.kg} barKg={barKg} /> : null}
      {bar === 'disques' && !next?.kg ? (
        <Txt v="small" c="muted">{tr('Note seulement les disques, des deux côtés, sans la barre.')}</Txt>
      ) : null}

      <Row style={{ gap: 6 }}>
        <Txt v="small" c="muted" style={{ width: 34, textAlign: 'center' }}>{tr('N°')}</Txt>
        {side ? <Txt v="small" c="muted" style={{ flex: 1, textAlign: 'center' }}>{side !== 'kg' ? side.label : bar === 'disques' ? tr('Disques (kg)') : 'kg'}</Txt> : null}
        <Txt v="small" c="muted" style={{ flex: 1, textAlign: 'center' }}>{ex.mode === 'reps' ? tr('Répétitions') : long ? tr('Minutes') : tr('Secondes')}</Txt>
        <View style={{ width: ex.mode === 'time' ? 94 : 48 }} />
      </Row>
      {ex.sets.map((x) => (
        <SetRow key={x.id} ex={ex} set={x} index={x.kind === 'work' ? ++n : n} />
      ))}
      <Button kind="plain" icon="plus" label={tr('Ajouter une série')} onPress={() => addSet(ex.id)} />
    </Card>
  );
}

function RestBar() {
  const c = useColors();
  const { bottom } = useSafeAreaInsets();
  const rest = useStore((s) => s.active?.rest);
  const now = useNow(250);
  const left = rest ? Math.ceil((rest.endsAt - now) / 1000) : 0;

  if (!rest || left <= 0) return null; // `useRestEnd` termine le repos et sonne.
  return (
    <View style={{ backgroundColor: c.surface, borderTopWidth: 1, borderColor: c.line, paddingBottom: bottom }}>
      <View style={{ padding: 14, gap: 10, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
        <Meter ratio={left / rest.totalSec} color={c.accent} label={tr('Repos restant')} />
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Txt v="small" c="muted">{tr('Repos')}</Txt>
            <Txt v="title">{clock(left)}</Txt>
          </View>
          <Row style={{ gap: 6 }}>
            <Button kind="plain" label="−15" onPress={() => adjustRest(-15)} />
            <Button kind="plain" label="+15" onPress={() => adjustRest(15)} />
            <Button label={tr('Passer')} onPress={stopRest} />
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
  const [doubt, setDoubt] = useState<ReturnType<typeof doubtfulDuration>>(null);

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
  const save = (minutes: number | null) => {
    const id = finishActive(minutes);
    if (id) router.replace({ pathname: '/workout/[id]', params: { id, fresh: '1', ...(active.free ? { free: '1' } : null) } });
  };
  const finish = async () => {
    if (!doneSetCount(active)) return notice(tr('Aucune série validée'), tr('Coche au moins une série avant de terminer.'));
    if (left && !(await confirm(tr('Terminer la séance ?'), left === 1 ? tr('1 série non validée ne sera pas gardée.') : tr('{0} ne seront pas gardées.', plural(left, 'série non validée', 'séries non validées')), tr('Terminer'))))
      return;
    const odd = doubtfulDuration(active, Date.now());
    if (odd) setDoubt(odd);
    else save(null);
  };
  const drop = async () => {
    if (!(await confirm(tr('Abandonner la séance ?'), tr('Rien ne sera enregistré.'), tr('Abandonner'), 'danger'))) return;
    discardActive();
    router.dismissTo('/');
  };

  if (doubt) return <DurationCheck {...doubt} onSave={save} onBack={() => setDoubt(null)} />;
  return (
    <Page footer={<RestBar />}>
      <Card>
        <TextInput
          accessibilityLabel={tr('Nom de la séance')} value={savedName(active.title)} onChangeText={renameActive} maxLength={60}
          style={{ fontSize: 17, fontFamily: FONT.strong, color: c.text, padding: 0, minHeight: 30 }}
        />
        <Row style={{ justifyContent: 'space-between' }}>
          <Elapsed from={active.startedAt} />
          <View style={{ alignItems: 'flex-end' }}>
            <Txt v="strong">{plural(doneSetCount(active), 'série')}</Txt>
            <Txt c="muted">{workoutVolume(active) ? volumeLabel(workoutVolume(active)) : kg(0)}</Txt>
          </View>
        </Row>
      </Card>

      {active.exercises.length && !doneSetCount(active) && !checked && !locked ? (
        <Button kind="plain" icon="heart" label={tr('Comment tu te sens ? Adapter la séance')} onPress={() => router.push('/check')} />
      ) : null}
      {hasPast ? (
        <Card>
          <Txt v="strong">{tr('Séance fantôme : contre toi-même')}</Txt>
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
        <Empty title={tr('Par quoi commences-tu ?')} text={tr('Choisis un ou plusieurs exercices. Tu pourras en ajouter pendant la séance.')} />
      )}

      <Button
        icon="plus" label={tr('Ajouter des exercices')} kind={active.exercises.length ? 'plain' : 'primary'}
        onPress={() => router.push('/pick')}
      />
      {active.exercises.length ? <Button label={tr('Terminer la séance')} icon="check" onPress={finish} /> : null}
      <Button kind="danger" label={tr('Abandonner')} onPress={drop} />
    </Page>
  );
}
