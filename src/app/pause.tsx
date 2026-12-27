import { useState } from 'react';

import { localized, tr } from '@/i18n';
import { addDays, dayKey, dayLabel, daysBetween, plural } from '@/lib/format';
import { isPaused } from '@/lib/pause';
import { endPause, startPause, useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Chip, GlossCard, Page, Row, Txt } from '@/ui/kit';

const LENGTHS = localized([
  { days: 7, label: '1 semaine' }, { days: 14, label: '2 semaines' }, { days: 28, label: '4 semaines' }, { days: 0, label: 'Je ne sais pas' },
], ['label']);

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
        <Txt v="title">{tr('Tout est en pause')}</Txt>
        <GlossCard>
          <Txt v="heading" c="onGloss">{tr('{0} de pause', plural(daysBetween(current.from, today) + 1, 'jour'))}</Txt>
          <Txt c="onGlossMuted">{current.to ? tr('Elle se termine toute seule après le {0}.', dayLabel(current.to)) : tr('Elle dure jusqu’à ce que tu l’arrêtes.')}</Txt>
        </GlossCard>
        <Info icon="flame" title={p.streak ? tr('Ton streak de {0} t’attend', plural(p.streak, 'semaine')) : tr('Ton streak t’attend')} text={tr('Les semaines de pause ne comptent ni pour ni contre toi.')} />
        <Info icon="flag" title={tr('Tes dates se décalent')} text={tr('Chaque jour de pause repousse d’un jour l’échéance de tes objectifs et de tes mises.')} />
        <Button label={tr('Je reprends')} icon="play" onPress={endPause} />
      </Page>
    );

  return (
    <Page>
      <Txt v="title">{tr('Pause protégée')}</Txt>
      <Txt c="muted">{tr('Vacances, blessure, examens : souffle, rien n’est perdu.')}</Txt>
      <Card>
        <Txt v="strong">{tr('Combien de temps ?')}</Txt>
        <Row style={{ flexWrap: 'wrap' }}>
          {LENGTHS.map((l) => <Chip key={l.days} label={l.label} on={l.days === days} onPress={() => setDays(l.days)} />)}
        </Row>
        <Txt v="small" c="muted">{tr('Tu peux reprendre avant quand tu veux.')}</Txt>
      </Card>
      <Info icon="flame" title={tr('Ton streak est gardé')} text={p.streak ? tr('{0}, au chaud jusqu’à ton retour.', plural(p.streak, 'semaine')) : tr('Il ne bouge pas pendant la pause.')} />
      <Info icon="flag" title={tr('Tes objectifs t’attendent')} text={goals.some((g) => g.deadline) ? tr('Leurs dates reculent d’autant de jours que ta pause.') : tr('Ils reprennent là où tu les as laissés.')} />
      <Info icon="moon" title={tr('Pas de rappel')} text={tr('Je ne t’enverrai aucun rappel de séance pendant ce temps.')} />
      <Button label={tr('Mettre en pause')} icon="pause" onPress={() => startPause(days ? addDays(today, days - 1) : null)} />
      <Txt v="small" c="muted">{tr('En cas de blessure, attends l’accord d’un professionnel de santé avant de reprendre.')}</Txt>
    </Page>
  );
}
