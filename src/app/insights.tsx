import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { num, plural } from '@/lib/format';
import { insights, MIN_SESSIONS, type Insight } from '@/lib/insights';
import { usePremium } from '@/lib/premium';
import { useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { Button, Card, Empty, GlossCard, Meter, Page, Row, Txt } from '@/ui/kit';
import { openPremium, PremiumCard } from '@/ui/premium';
import { useColors } from '@/ui/theme';

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n))} %`;

const headline = (i: Insight) => {
  const best = i.a.score >= i.b.score ? i.a : i.b;
  return `${best.label.replace('elle est', 'ton énergie est')}, tu soulèves plus`;
};

export default function Insights() {
  const c = useColors();
  const { locked } = usePremium();
  const workouts = useStore((s) => s.workouts);
  const checks = useStore((s) => s.checks);
  const { ready, list } = useMemo(() => insights(workouts, checks), [workouts, checks]);
  // Un lien en faveur des nuits courtes ou de la fatigue reste visible, mais n'est jamais mis en avant comme un conseil.
  const clear = list.find((i) => Math.abs(i.a.score - i.b.score) >= 2 && (!['sommeil', 'energie'].includes(i.id) || i.a.score > i.b.score)) ?? null;

  return (
    <Page>
      <Txt v="title">Ce qui te réussit</Txt>
      {list.length && locked ? (
        <PremiumCard
          title={list.length > 1 ? `${list.length} liens trouvés` : 'Un premier lien trouvé'}
          text="Tes séances sont assez nombreuses pour voir ce qui joue sur ta force. Premium te montre lesquels, chiffres à l’appui."
        />
      ) : list.length ? (
        <>
          <GlossCard>
            <Txt v="heading" c="onGloss">{clear ? headline(clear) : 'Rien ne se détache vraiment'}</Txt>
            <Txt c="onGlossMuted">{clear ? 'C’est ton lien le plus net pour l’instant.' : 'Tes séances se ressemblent, quelles que soient les conditions. C’est plutôt bon signe.'}</Txt>
          </GlossCard>
          {list.map((i) => (
            <Card key={i.id}>
              <Txt v="heading">{i.title}</Txt>
              {[i.a, i.b].map((g, k) => (
                <View key={g.label} style={{ gap: 6 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Txt v="small" c="muted" style={{ flex: 1 }}>{g.label}, {plural(g.count, 'séance')}</Txt>
                    <Txt v="strong">{signed(g.score)}</Txt>
                  </Row>
                  <Meter ratio={0.5 + g.score / 20} color={k ? c.bar : c.accent} label={g.label} />
                </View>
              ))}
            </Card>
          ))}
          <Txt v="small" c="muted">
            Le pourcentage compare ta force du jour à la moyenne de tes trois séances précédentes sur les mêmes exercices.
          </Txt>
        </>
      ) : (
        <Empty
          title={ready < MIN_SESSIONS ? `${plural(ready, 'séance')} sur ${MIN_SESSIONS}` : 'Il me manque de la variété'}
          text={ready < MIN_SESSIONS
            ? 'Il me faut au moins 15 séances comparables pour chercher des liens. Réponds à la météo du corps avant tes séances : le sommeil et l’énergie comptent aussi.'
            : 'Tu t’entraînes toujours dans les mêmes conditions. Réponds à la météo du corps avant tes séances pour voir l’effet du sommeil.'}
          action={locked ? <Button label="Découvrir Premium" onPress={openPremium} /> : <Button label="Répondre pour aujourd’hui" onPress={() => router.push('/check')} />}
        />
      )}
      <Info icon="shield" title="À prendre avec du recul" text="Ce sont des liens dans tes données, pas des preuves. Tout est calculé sur ton téléphone." />
    </Page>
  );
}
