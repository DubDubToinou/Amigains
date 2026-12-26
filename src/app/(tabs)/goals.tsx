import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { exerciseName } from '@/data/catalog';
import { dayLabel, kg, num, parseNum, plural, volumeLabel } from '@/lib/format';
import { goalProgress } from '@/lib/goals';
import type { Goal } from '@/lib/types';
import { deleteGoal, logWeight, useStore } from '@/store/store';
import { Bars } from '@/ui/charts';
import { confirm, notice } from '@/ui/dialogs';
import { QuestList } from '@/ui/game';
import { useNow, useProgress } from '@/ui/hooks';
import { Button, Card, Empty, Field, IconButton, Meter, Page, Row, Txt } from '@/ui/kit';
import { useColors } from '@/ui/theme';

function goalText(g: Goal) {
  switch (g.type) {
    case 'lift': return { title: `${exerciseName(g.exerciseId)} à ${kg(g.target)}`, value: kg };
    case 'bodyweight': return { title: `Peser ${kg(g.target)}`, value: kg };
    case 'sessions': return { title: `Faire ${plural(g.target, 'séance')}`, value: (n: number) => plural(n, 'séance') };
    case 'volume': return { title: `Soulever ${volumeLabel(g.target)}`, value: volumeLabel };
  }
}

export default function Goals() {
  const c = useColors();
  const now = useNow(60000);
  const p = useProgress();
  const goals = useStore((s) => s.goals);
  const workouts = useStore((s) => s.workouts);
  const weights = useStore((s) => s.weights);
  const [text, setText] = useState('');
  const recent = weights.slice(-12);
  const low = Math.min(...recent.map((w) => w.kg));

  return (
    <Page top>
      <Txt v="title">Objectifs</Txt>
      {goals.map((g) => {
        const r = goalProgress(g, workouts, weights, now);
        const t = goalText(g);
        return (
          <Card key={g.id}>
            <Row style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Txt v="heading">{t.title}</Txt>
                <Txt v="small" c={r.late ? 'danger' : 'muted'}>
                  {r.reached ? 'Objectif atteint' : g.deadline ? `${r.late ? 'Échéance passée le' : 'Avant le'} ${dayLabel(g.deadline)}` : 'Sans date limite'}
                </Txt>
              </View>
              <IconButton
                icon="trash" label="Supprimer l’objectif"
                onPress={async () => {
                  if (await confirm('Supprimer cet objectif ?', 'Tes séances sont conservées.', 'Supprimer')) deleteGoal(g.id);
                }}
              />
            </Row>
            <Meter ratio={r.ratio} color={r.reached ? c.goldFill : c.accent} label={t.title} />
            <Txt v="small" c="muted">Aujourd’hui : {t.value(r.current)}</Txt>
          </Card>
        );
      })}
      {goals.length ? null : (
        <Empty title="Donne-toi un cap" text="Un poids à soulever, un nombre de séances, un volume ou un poids de corps : la progression se met à jour toute seule." />
      )}
      <Button icon="plus" label="Ajouter un objectif" onPress={() => router.push('/goal-new')} />

      <QuestList title="Quêtes de la semaine" quests={p.quests.filter((q) => q.period === 'week')} />
      <QuestList title="Défi du mois" quests={p.quests.filter((q) => q.period === 'month')} />

      <Card>
        {recent.length > 1 ? (
          <Bars
            title="Poids de corps"
            dots
            data={recent.map((w) => ({
              key: w.date, value: w.kg - low, label: dayLabel(w.date), detail: `${dayLabel(w.date)} : ${kg(w.kg)}`,
            }))}
          />
        ) : (
          <>
            <Txt v="heading">Poids de corps</Txt>
            {recent[0] ? <Txt c="muted">{dayLabel(recent[0].date)} : {kg(recent[0].kg)}</Txt> : null}
          </>
        )}
        <Field label="Ma pesée du jour (kg)" keyboardType="decimal-pad" placeholder="72,5" value={text} onChangeText={setText} maxLength={6} />
        <Button
          kind="plain" label="Enregistrer la pesée"
          onPress={() => {
            const n = parseNum(text);
            if (!n || n < 25 || n > 400) return notice('Poids non reconnu', `Saisis un nombre entre 25 et ${num(400)}.`);
            logWeight(n);
            setText('');
          }}
        />
        <Txt v="small" c="muted">Tes pesées restent sur ce téléphone.</Txt>
      </Card>
    </Page>
  );
}
