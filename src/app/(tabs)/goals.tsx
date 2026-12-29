import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { tr } from '@/i18n';
import { dayKey, dayLabel, kg, num, parseNum, plural } from '@/lib/format';
import { goalProgress } from '@/lib/goals';
import { trackStates } from '@/lib/firsts';
import { goalPath } from '@/lib/path';
import { isPaused } from '@/lib/pause';
import { SEASON_WEEKS, seasonWeek } from '@/lib/season';
import { logWeight, useStore } from '@/store/store';
import { Bars } from '@/ui/charts';
import { Disc } from '@/ui/blocks';
import { BrandBar } from '@/ui/brand';
import { notice } from '@/ui/dialogs';
import { QuestList } from '@/ui/game';
import { useFeature, useNow, useProgress } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Empty, Field, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { goalText } from '@/ui/labels';
import { useColors } from '@/ui/theme';

export default function Goals() {
  const c = useColors();
  const now = useNow(60000);
  const p = useProgress();
  const goals = useStore((s) => s.goals);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const pauses = useStore((s) => s.pauses);
  const steps = useStore((s) => s.steps);
  const season = useStore((s) => s.seasons).find((x) => !x.endedAt);
  const withSeasons = useFeature('seasons');
  const paused = isPaused(pauses, dayKey(now));
  const firsts = trackStates(workouts, weights, steps);
  const week = season ? seasonWeek(season, now) : 0;
  const [text, setText] = useState('');
  const recent = weights.slice(-12);
  const low = Math.min(...recent.map((w) => w.kg));

  return (
    <Page top>
      <BrandBar />
      <Txt v="title">{tr('Objectifs')}</Txt>
      {paused ? (
        <Card style={{ paddingVertical: 8 }}>
          <ListRow title={tr('Tes objectifs sont en pause')} subtitle={tr('Tes dates et ton streak t’attendent')} left={<Disc icon="pause" />} onPress={() => router.push('/pause')} />
        </Card>
      ) : null}
      {goals.map((g) => {
        const r = goalProgress(g, workouts, weights, now, pauses);
        const next = goalPath(g, workouts, weights, pauses, now).steps.find((x) => !x.done);
        const t = goalText(g);
        return (
          <Pressable
            key={g.id} accessibilityRole="button" accessibilityHint={tr('Ouvre les étapes de l’objectif')}
            onPress={() => router.push({ pathname: '/goal/[id]', params: { id: g.id } })}>
            <Card>
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1 }}>
                  <Txt v="heading">{t.title}</Txt>
                  <Txt v="small" c={r.late ? 'danger' : 'muted'}>
                    {r.reached ? tr('Objectif atteint') : r.deadline ? `${r.late ? tr('Échéance passée le') : tr('Avant le')} ${dayLabel(r.deadline)}` : tr('Sans date limite')}
                  </Txt>
                </View>
                <Icon name="next" size={20} color={c.muted} />
              </Row>
              <Meter ratio={r.ratio} color={r.reached ? c.goldFill : c.accent} label={t.title} />
              <Txt v="small" c="muted">
                {tr('Aujourd’hui : {0}{1}', t.value(r.current), next && !r.reached && next.value !== g.target ? tr('. Prochaine étape : {0}{1}', t.value(next.value), next.date && !r.late ? tr(', le {0}', dayLabel(next.date)) : '') : '')}
              </Txt>
            </Card>
          </Pressable>
        );
      })}
      {goals.length ? null : (
        <Empty title={tr('Donne-toi un cap')} text={tr('Un poids à soulever, un nombre de séances, un volume ou un poids de corps : la progression se met à jour toute seule.')} />
      )}
      <Button icon="plus" label={tr('Ajouter un objectif')} onPress={() => router.push('/goal-new')} />

      <Card>
        {withSeasons ? (
          <ListRow
            title={tr('Ma saison')} left={<Disc icon="flag" />} onPress={() => router.push('/season')}
            subtitle={season ? (week > SEASON_WEEKS ? tr('Terminée, ton film est prêt') : tr('Semaine {0} sur {1}', week, SEASON_WEEKS)) : tr('12 semaines, un seul grand objectif')}
          />
        ) : null}
        <ListRow
          title={tr('Mes premières fois')} left={<Disc icon="medal" />} onPress={() => router.push('/firsts')}
          subtitle={tr('{0} sur {1}', plural(firsts.reduce((n, x) => n + x.next, 0), 'étape franchie', 'étapes franchies'), firsts.reduce((n, x) => n + x.track.steps.length, 0))}
        />
        {paused ? null : (
          <ListRow title={tr('Faire une pause protégée')} subtitle={tr('Vacances, blessure, examens')} left={<Disc icon="pause" />} onPress={() => router.push('/pause')} />
        )}
      </Card>

      <QuestList title={tr('Quêtes de la semaine')} quests={p.quests.filter((q) => q.period === 'week')} />
      <QuestList title={tr('Défi du mois')} quests={p.quests.filter((q) => q.period === 'month')} />

      <Card>
        {recent.length > 1 ? (
          <Bars
            title={tr('Poids de corps')}
            dots
            data={recent.map((w) => ({
              key: w.date, value: w.kg - low, label: dayLabel(w.date), detail: tr('{0} : {1}', dayLabel(w.date), kg(w.kg)),
            }))}
          />
        ) : (
          <>
            <Txt v="heading">{tr('Poids de corps')}</Txt>
            {recent[0] ? <Txt c="muted">{tr('{0} : {1}', dayLabel(recent[0].date), kg(recent[0].kg))}</Txt> : null}
          </>
        )}
        <Field label={tr('Ma pesée du jour (kg)')} keyboardType="decimal-pad" placeholder={num(72.5)} value={text} onChangeText={setText} maxLength={6} />
        <Button
          kind="plain" label={tr('Enregistrer la pesée')}
          onPress={() => {
            const n = parseNum(text);
            if (!n || n < 25 || n > 400) return notice(tr('Poids non reconnu'), tr('Saisis un nombre entre 25 et {0}.', num(400)));
            logWeight(n);
            setText('');
          }}
        />
        <Txt v="small" c="muted">{tr('Tes pesées restent sur ce téléphone.')}</Txt>
      </Card>
    </Page>
  );
}
