import { router } from 'expo-router';
import { useState } from 'react';

import { FOODS } from '@/data/foods';
import { savedName, tr } from '@/i18n';
import { forGrams, proteinFor } from '@/lib/food';
import { kg, num } from '@/lib/format';
import { getState, updateFood } from '@/store/store';
import { Info } from '@/ui/blocks';
import { Button, Card, GlossCard, ListRow, Page, Row, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';

const EXAMPLES = ['Blanc de poulet cuit', 'Lentilles cuites', 'Œufs durs', 'Yaourt grec 0 %', 'Tofu ferme'];

export default dailyScreen(Protein);

function Protein() {
  const [weight, setWeight] = useState(() => Math.round(getState().weights.at(-1)?.kg ?? 70));
  const goal = proteinFor(weight);
  const move = (d: number) => setWeight((n) => Math.min(200, Math.max(35, n + d)));
  return (
    <Page>
      <Txt v="title">{tr('Tes protéines')}</Txt>
      <Txt c="muted">{tr('Un repère simple, pas un régime.')}</Txt>
      <GlossCard>
        <Txt c="onGlossMuted">{tr('Ton repère par jour')}</Txt>
        <Txt v="hero" c="onGloss">{tr('Environ {0} g', num(goal))}</Txt>
        <Txt c="onGloss">{tr('Soit 4 repas de {0} g à peu près.', num(Math.round(goal / 4)))}</Txt>
      </GlossCard>
      <Card>
        <Txt v="strong">{tr('Ton poids')}</Txt>
        <Row>
          <Button kind="plain" label="−" onPress={() => move(-1)} style={{ width: 56 }} />
          <Txt v="title" style={{ flex: 1, textAlign: 'center' }} accessibilityLiveRegion="polite">{kg(weight)}</Txt>
          <Button kind="plain" label="+" onPress={() => move(1)} style={{ width: 56 }} />
        </Row>
      </Card>
      <Card>
        <Txt v="heading">{tr('À quoi ça ressemble ?')}</Txt>
        {FOODS.filter((x) => EXAMPLES.includes(x.name)).map((x) => (
          <ListRow
            key={x.name} title={savedName(x.name)} subtitle={`${num(x.portion)} g, ${x.unit}`}
            right={<Txt v="strong">{num(Math.round(forGrams(x, x.portion).protein))} g</Txt>}
          />
        ))}
      </Card>
      <Info
        icon="shield" title={tr('D’où vient ce chiffre')}
        text={tr('1,6 g par kilo de poids, pour un adulte en bonne santé qui fait de la musculation. Grossesse, moins de 18 ans, problème de reins ou maladie : demande d’abord à ton médecin.')}
      />
      <Button label={tr('Utiliser ce repère')} onPress={() => { updateFood({ proteinGoal: goal }); router.back(); }} />
      <Button kind="plain" label={tr('Ne pas avoir de repère')} onPress={() => { updateFood({ proteinGoal: null }); router.back(); }} />
    </Page>
  );
}
