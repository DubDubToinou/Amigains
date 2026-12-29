import { router } from 'expo-router';
import { useState } from 'react';

import { PROGRAMS } from '@/data/programs';
import { savedName, tr } from '@/i18n';
import { plural } from '@/lib/format';
import { AUTO, timeLabel, usualTime, WEEK } from '@/lib/schedule';
import type { Routine, SessionPick, TrainingDay } from '@/lib/types';
import { programLocked, usePremium } from '@/lib/premium';
import { getState, saveSchedule, useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { Button, Card, Chip, Page, Row, Txt } from '@/ui/kit';
import { openPremium } from '@/ui/premium';
import { TimePicker } from '@/ui/time';

const same = (a: SessionPick, b: SessionPick) => a.type === b.type && (a.type === 'auto' || (b.type !== 'auto' && a.id === b.id));
const options = (routines: Routine[], locked: boolean, days: TrainingDay[]): { pick: SessionPick; label: string }[] => [
  { pick: AUTO, label: tr('Choisis pour moi') },
  ...routines.filter((r) => r.exercises.length).map((r) => ({ pick: { type: 'routine' as const, id: r.id }, label: savedName(r.name) })),
  // Un programme réservé déjà placé sur un jour reste choisi.
  ...PROGRAMS.filter((p) => !programLocked(p.id, locked) || days.some((d) => same(d.pick, { type: 'program', id: p.id }))).map((p) => ({ pick: { type: 'program' as const, id: p.id }, label: savedName(p.name) })),
];

export default function TrainingScreen() {
  const { locked } = usePremium();
  const routines = useStore((s) => s.routines);
  const [days, setDays] = useState<TrainingDay[]>(() => getState().schedule);
  const [open, setOpen] = useState<number | null>(null);
  const list = options(routines, locked, getState().schedule);
  const patch = (weekday: number, p: Partial<TrainingDay>) => setDays(days.map((d) => (d.weekday === weekday ? { ...d, ...p } : d)));

  const toggle = (weekday: number) => {
    if (days.some((d) => d.weekday === weekday)) return setDays(days.filter((d) => d.weekday !== weekday));
    const time = days.at(-1)?.time ?? usualTime(getState().workouts);
    setDays([...days, { weekday, time, pick: AUTO }].sort((a, b) => a.weekday - b.weekday));
    setOpen(weekday);
  };

  return (
    <Page>
      <Txt v="title">{tr('Tes jours d’entraînement')}</Txt>
      <Txt c="muted">{tr('Choisis tes jours, puis la séance et l’heure de chacun. Tu pourras changer l’heure le matin même.')}</Txt>
      <Card>
        <Row style={{ flexWrap: 'wrap' }}>
          {WEEK.map((name, i) => <Chip key={name} label={name} on={days.some((d) => d.weekday === i)} onPress={() => toggle(i)} />)}
        </Row>
      </Card>
      {days.map((d) => {
        const label = (list.find((o) => same(o.pick, d.pick)) ?? list[0]).label;
        return (
          <Card key={d.weekday}>
            <Txt v="heading">{WEEK[d.weekday]}</Txt>
            {open === d.weekday ? (
              <>
                <TimePicker value={d.time} onChange={(time) => patch(d.weekday, { time })} />
                <Txt v="strong">{tr('Quelle séance ?')}</Txt>
                <Row style={{ flexWrap: 'wrap' }}>
                  {list.map((o) => (
                    <Chip key={o.pick.type === 'auto' ? 'auto' : o.pick.id} label={o.label} on={same(o.pick, d.pick)} onPress={() => patch(d.weekday, { pick: o.pick })} />
                  ))}
                </Row>
                {locked ? <Button kind="plain" icon="star" label={tr('Tous les programmes avec Premium')} onPress={openPremium} /> : null}
              </>
            ) : (
              <Row>
                <Txt c="muted" style={{ flex: 1 }}>{label}, {timeLabel(d.time)}</Txt>
                <Button kind="plain" label={tr('Modifier')} style={{ minHeight: 40, paddingVertical: 6 }} onPress={() => setOpen(d.weekday)} />
              </Row>
            )}
          </Card>
        );
      })}
      <Button label={tr('Enregistrer')} onPress={() => { saveSchedule(days); router.back(); }} />
      <Info
        icon="calendar" title={days.length ? tr('Objectif : {0} par semaine', plural(Math.min(6, days.length), 'séance')) : tr('Aucun jour choisi')}
        text={days.length ? tr('Ton objectif de la semaine suit tes jours. Les autres jours sont des jours de repos.') : tr('Sans jours choisis, je te propose une séance selon ton rythme.')}
      />
    </Page>
  );
}
