import { useState } from 'react';

import { addDays, dayKey, dayLabel, daysBetween, plural } from '@/lib/format';
import { isPaused } from '@/lib/pause';
import { endPause, startPause, useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Chip, GlossCard, Page, Row, Txt } from '@/ui/kit';

const LENGTHS = [
  { days: 7, label: '1 semaine' }, { days: 14, label: '2 semaines' }, { days: 28, label: '4 semaines' }, { days: 0, label: 'Je ne sais pas' },
];

export default function PauseScreen() {
  const now = useNow(60000);
  const today = dayKey(now);
  const p = useProgress();
  const pauses = useStore((s) => s.pauses);
  const goals = useStore((s) => s.goals);
  const [days, setDays] = useState(7);
  const current = isPaused(pauses, today) ? pauses.find((x) => x.from <= today && (x.to === null || today <= x.to)) : null;

  if (current)
    return (
      <Page>
        <Txt v="title">Tout est en pause</Txt>
        <GlossCard>
          <Txt v="heading" c="onGloss">{plural(daysBetween(current.from, today) + 1, 'jour')} de pause</Txt>
          <Txt c="onGlossMuted">{current.to ? `Elle se termine toute seule après le ${dayLabel(current.to)}.` : 'Elle dure jusqu’à ce que tu l’arrêtes.'}</Txt>
        </GlossCard>
        <Info icon="flame" title={p.streak ? `Ton streak de ${plural(p.streak, 'semaine')} t’attend` : 'Ton streak t’attend'} text="Les semaines de pause ne comptent ni pour ni contre toi." />
        <Info icon="flag" title="Tes dates se décalent" text="Chaque jour de pause repousse d’un jour l’échéance de tes objectifs et de tes mises." />
        <Button label="Je reprends" icon="play" onPress={endPause} />
      </Page>
    );

  return (
    <Page>
      <Txt v="title">Pause protégée</Txt>
      <Txt c="muted">Vacances, blessure, examens : souffle, rien n’est perdu.</Txt>
      <Card>
        <Txt v="strong">Combien de temps ?</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {LENGTHS.map((l) => <Chip key={l.days} label={l.label} on={l.days === days} onPress={() => setDays(l.days)} />)}
        </Row>
        <Txt v="small" c="muted">Tu peux reprendre avant quand tu veux.</Txt>
      </Card>
      <Info icon="flame" title="Ton streak est gardé" text={p.streak ? `${plural(p.streak, 'semaine')}, au chaud jusqu’à ton retour.` : 'Il ne bouge pas pendant la pause.'} />
      <Info icon="flag" title="Tes objectifs t’attendent" text={goals.some((g) => g.deadline) ? 'Leurs dates reculent d’autant de jours que ta pause.' : 'Ils reprennent là où tu les as laissés.'} />
      <Info icon="moon" title="Pas de rappel" text="Je ne t’enverrai aucun rappel de séance pendant ce temps." />
      <Button label="Mettre en pause" icon="pause" onPress={() => startPause(days ? addDays(today, days - 1) : null)} />
      <Txt v="small" c="muted">En cas de blessure, attends l’accord d’un professionnel de santé avant de reprendre.</Txt>
    </Page>
  );
}
