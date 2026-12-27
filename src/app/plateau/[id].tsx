import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { ago, dateLabel, kg } from '@/lib/format';
import { activeTweak, findPlateaus, FIXES, strengthHistory, variantOf } from '@/lib/plateau';
import type { TweakKind } from '@/lib/types';
import { applyTweak, stopTweak, useStore } from '@/store/store';
import { Curve, Info } from '@/ui/blocks';
import { useNow } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Empty, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

export default function PlateauScreen() {
  const c = useColors();
  const now = useNow(60000);
  const { id } = useLocalSearchParams<{ id: string }>();
  const workouts = useStore((s) => s.workouts);
  const tweaks = useStore((s) => s.tweaks);
  const [picked, setPicked] = useState<TweakKind>('leger');
  const history = strengthHistory(workouts, id).filter((h) => h.at > now - 120 * 86400000);
  if (history.length < 2)
    return <Page><Empty title="Pas assez de recul" text="Il faut plusieurs séances avec cet exercice pour voir une tendance." /></Page>;
  const plateau = findPlateaus(workouts, now).find((p) => p.exerciseId === id);
  const running = activeTweak(tweaks, id, now);
  const swap = variantOf(id);
  const kinds = (Object.keys(FIXES) as TweakKind[]).filter((k) => k !== 'variante' || swap);
  const line = history.map((h) => ({ x: h.at, y: h.best.e1rm }));

  return (
    <Page>
      <Txt v="title">{running ? 'On change un peu' : plateau ? 'Tu cales un peu' : 'Ta progression'}</Txt>
      <Txt c="muted">{exerciseName(id)}{plateau ? `, meilleure charge ${ago(plateau.since, now)}` : ''}</Txt>
      <Card>
        <Txt v="strong">Charge maximale estimée</Txt>
        <Curve line={line} label={`De ${kg(line[0].y)} à ${kg(line[line.length - 1].y)}`} />
        <Row style={{ justifyContent: 'space-between' }}>
          <Txt v="small" c="muted">{dateLabel(line[0].x)}</Txt>
          <Txt v="label">Dernière séance : {kg(Math.round(line[line.length - 1].y * 2) / 2)}</Txt>
        </Row>
      </Card>
      {running ? (
        <>
          <Info icon="swap" title={FIXES[running.kind].title} text={`${FIXES[running.kind].text} Jusqu’au ${dateLabel(running.until)}.${running.swap ? ` Mouvement choisi : ${exerciseName(running.swap)}.` : ''}`} />
          <Txt v="small" c="muted">Tes prochaines séances en tiennent compte toutes seules.</Txt>
          <Button kind="plain" label="Revenir à la normale" onPress={() => { stopTweak(id); router.back(); }} />
        </>
      ) : (
        <>
          <Txt v="heading">Trois façons d’en sortir</Txt>
          {kinds.map((k) => (
            <Pressable
              key={k} accessibilityRole="radio" accessibilityState={{ checked: k === picked }} onPress={() => setPicked(k)}
              style={{ borderRadius: 14, padding: 16, gap: 6, backgroundColor: c.surface, borderWidth: 2, borderColor: k === picked ? c.accent : 'transparent' }}>
              <Row>
                <Icon name={k === 'leger' ? 'bolt' : k === 'variante' ? 'swap' : 'moon'} size={22} color={c.accent} />
                <Txt v="strong" style={{ flex: 1 }}>{FIXES[k].title}</Txt>
              </Row>
              <Txt c="muted">{FIXES[k].text}{k === 'variante' && swap ? ` Je te propose : ${exerciseName(swap)}.` : ''}</Txt>
              {k === 'leger' ? <Txt v="label" c="accent">Un bon premier essai</Txt> : null}
            </Pressable>
          ))}
          <Button label={`Essayer pendant ${FIXES[picked].days / 7 === 1 ? 'une semaine' : `${FIXES[picked].days / 7} semaines`}`} onPress={() => { applyTweak(id, picked); router.back(); }} />
          <Txt v="small" c="muted">Dors-tu assez, manges-tu assez ? Un blocage vient souvent de là plutôt que du programme.</Txt>
        </>
      )}
    </Page>
  );
}
