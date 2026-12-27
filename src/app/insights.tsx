import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { tr } from '@/i18n';
import { num, percent, plural } from '@/lib/format';
import { insights, MIN_SESSIONS, type Insight } from '@/lib/insights';
import { usePremium } from '@/lib/premium';
import { useStore } from '@/store/store';
import { Info } from '@/ui/blocks';
import { Button, Card, Empty, GlossCard, Meter, Page, Row, Txt } from '@/ui/kit';
import { openPremium, PremiumCard } from '@/ui/premium';
import { useColors } from '@/ui/theme';

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${percent(Math.abs(n))}`;

const headline = (i: Insight) => {
  const high = i.a.score >= i.b.score;
  const when = i.id !== 'energie' ? (high ? i.a : i.b).label
    : high ? tr('Quand ton énergie est haute') : tr('Quand ton énergie est moyenne ou basse');
  return tr('{0}, tu soulèves plus', when);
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
      <Txt v="title">{tr('Ce qui te réussit')}</Txt>
      {list.length && locked ? (
        <PremiumCard
          title={list.length > 1 ? tr('{0} liens trouvés', list.length) : tr('Un premier lien trouvé')}
          text={tr('Tes séances sont assez nombreuses pour voir ce qui joue sur ta force. Premium te montre lesquels, chiffres à l’appui.')}
        />
      ) : list.length ? (
        <>
          <GlossCard>
            <Txt v="heading" c="onGloss">{clear ? headline(clear) : tr('Rien ne se détache vraiment')}</Txt>
            <Txt c="onGlossMuted">{clear ? tr('C’est ton lien le plus net pour l’instant.') : tr('Tes séances se ressemblent, quelles que soient les conditions. C’est plutôt bon signe.')}</Txt>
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
            {tr('Le pourcentage compare ta force du jour à la moyenne de tes trois séances précédentes sur les mêmes exercices.')}
          </Txt>
        </>
      ) : (
        <Empty
          title={ready < MIN_SESSIONS ? tr('{0} sur {1}', plural(ready, 'séance'), MIN_SESSIONS) : tr('Il me manque de la variété')}
          text={ready < MIN_SESSIONS
            ? tr('Il me faut au moins 15 séances comparables pour chercher des liens. Réponds à la météo du corps avant tes séances : le sommeil et l’énergie comptent aussi.')
            : tr('Tu t’entraînes toujours dans les mêmes conditions. Réponds à la météo du corps avant tes séances pour voir l’effet du sommeil.')}
          action={locked ? <Button label={tr('Découvrir Premium')} onPress={openPremium} /> : <Button label={tr('Répondre pour aujourd’hui')} onPress={() => router.push('/check')} />}
        />
      )}
      <Info icon="shield" title={tr('À prendre avec du recul')} text={tr('Ce sont des liens dans tes données, pas des preuves. Tout est calculé sur ton téléphone.')} />
    </Page>
  );
}
