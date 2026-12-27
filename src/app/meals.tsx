import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import type { Food } from '@/data/foods';
import { savedName, tr } from '@/i18n';
import { forGrams, mealsOf, proteinToday, searchFoods, slotOf, suggestions } from '@/lib/food';
import { dayKey, num, parseNum, plural } from '@/lib/format';
import { addMeal, deleteMeal, toggleFavoriteMeal, updateFood, useStore } from '@/store/store';
import { Disc, Figure } from '@/ui/blocks';
import { notice } from '@/ui/dialogs';
import { useNow } from '@/ui/hooks';
import { Button, Card, Field, GlossCard, IconButton, ListRow, Meter, Page, Row, Txt } from '@/ui/kit';
import { dailyScreen } from '@/ui/premium';
import { useColors } from '@/ui/theme';

type Draft = { name: string; protein: number; kcal: number | null; portion: number };
type Params = { name?: string; protein?: string; kcal?: string; portion?: string };

export default dailyScreen(Meals);

function Meals() {
  const c = useColors();
  const now = useNow(60000);
  const today = dayKey(now);
  const scanned = useLocalSearchParams<Params>();
  const meals = useStore((s) => s.meals);
  const favorites = useStore((s) => s.favoriteMeals);
  const { proteinGoal, showKcal } = useStore((s) => s.food);
  const [query, setQuery] = useState('');
  const [food, setFood] = useState<Draft | null>(() =>
    scanned.name ? {
      name: scanned.name, protein: Number(scanned.protein), kcal: scanned.kcal ? Number(scanned.kcal) : null, portion: Number(scanned.portion),
    } : null);
  const [grams, setGrams] = useState(scanned.portion ?? '');
  const [free, setFree] = useState({ open: false, name: '', protein: '', kcal: '' });

  const list = mealsOf(meals, today);
  const eaten = proteinToday(meals, today);
  const kcal = list.reduce((n, m) => n + (m.kcal ?? 0), 0);
  const ideas = suggestions(meals, favorites, now);
  const found = searchFoods(query);
  const slot = slotOf(now);
  const n = parseNum(grams);
  const part = food && n ? forGrams(food, n) : null;
  const pick = (x: Food) => {
    setFood(x);
    setGrams(String(x.portion));
    setQuery('');
  };

  return (
    <Page>
      <Txt v="title">{tr('Tes repas')}</Txt>
      <GlossCard>
        <Row style={{ alignItems: 'flex-start' }}>
          <Figure gloss value={`${num(eaten)} g`} label={tr('de protéines aujourd’hui')} />
          {proteinGoal ? <Figure gloss value={eaten >= proteinGoal ? tr('Atteint') : `${num(proteinGoal - eaten)} g`} label={eaten >= proteinGoal ? tr('ton repère') : tr('pour ton repère')} /> : null}
          {showKcal ? <Figure gloss value={num(kcal)} label={tr('kcal notées')} /> : null}
        </Row>
        {proteinGoal ? <Meter ratio={eaten / proteinGoal} color={c.goldFill} label={tr('Protéines du jour')} /> : null}
      </GlossCard>

      {ideas.length ? (
        <Card>
          <Txt v="heading">{tr('En un geste')}</Txt>
          {ideas.map((x) => (
            <ListRow
              key={x.name} title={savedName(x.name)} subtitle={`${x.why}, ${num(x.protein)} g`}
              right={<Button kind="plain" label={tr('Ajouter')} style={{ minHeight: 40, paddingVertical: 6 }} onPress={() => addMeal(x)} />}
            />
          ))}
        </Card>
      ) : null}

      <Card>
        <Txt v="heading">{tr('Ajouter : {0}', slot.name.toLowerCase())}</Txt>
        {food ? (
          <>
            <ListRow title={savedName(food.name)} subtitle={tr('Toucher pour changer')} onPress={() => setFood(null)} />
            <Field label={tr('Quantité (g)')} keyboardType="number-pad" value={grams} onChangeText={setGrams} maxLength={4} />
            {part ? <Txt v="strong">{tr('{0} g de protéines{1}', num(part.protein), showKcal && part.kcal !== null ? tr(', {0} kcal', num(part.kcal)) : '')}</Txt> : null}
            <Button
              label={tr('Ajouter')} disabled={!part}
              onPress={() => {
                if (!part) return;
                addMeal({ name: `${food.name}, ${num(n!)} g`, ...part });
                setFood(null);
              }}
            />
          </>
        ) : (
          <>
            <Field label={tr('Chercher un aliment')} placeholder={tr('Poulet, lentilles, yaourt')} value={query} onChangeText={setQuery} autoCorrect={false} />
            {found.map((x) => (
              <ListRow key={x.name} title={savedName(x.name)} subtitle={tr('{0} g, {1} : {2} g de protéines', num(x.portion), x.unit, num(Math.round(forGrams(x, x.portion).protein)))} onPress={() => pick(x)} />
            ))}
            {query.trim() && !found.length ? <Txt c="muted">{tr('Pas dans la liste. Scanne le produit ou note-le à la main.')}</Txt> : null}
            <Row>
              <Button kind="plain" icon="barcode" label={tr('Scanner')} style={{ flex: 1 }} onPress={() => router.push('/scan')} />
              <Button kind="plain" icon="plus" label={tr('À la main')} style={{ flex: 1 }} onPress={() => setFree({ ...free, open: !free.open })} />
            </Row>
          </>
        )}
        {free.open && !food ? (
          <View style={{ gap: 12 }}>
            <Field label={tr('Mon plat')} placeholder={tr('Bowl saumon et avocat')} value={free.name} onChangeText={(name) => setFree({ ...free, name })} maxLength={60} />
            <Field label={tr('Protéines (g)')} keyboardType="decimal-pad" value={free.protein} onChangeText={(protein) => setFree({ ...free, protein })} maxLength={5} />
            {showKcal ? <Field label={tr('Calories (facultatif)')} keyboardType="number-pad" value={free.kcal} onChangeText={(k) => setFree({ ...free, kcal: k })} maxLength={5} /> : null}
            <Button
              label={tr('Ajouter ce plat')}
              onPress={() => {
                const protein = parseNum(free.protein);
                if (!free.name.trim() || protein === null || protein > 300) return notice(tr('Il manque une information'), tr('Donne un nom et une quantité de protéines entre 0 et 300 g.'));
                addMeal({ name: free.name.trim(), protein, kcal: parseNum(free.kcal) });
                setFree({ open: false, name: '', protein: '', kcal: '' });
              }}
            />
          </View>
        ) : null}
      </Card>

      <Card>
        <Txt v="heading">{tr('Aujourd’hui')}</Txt>
        {list.map((m) => (
          <ListRow
            key={m.id} title={savedName(m.name)} left={<Disc icon="meal" />}
            subtitle={`${slotOf(m.at).name}, ${num(m.protein)} g${showKcal && m.kcal !== null ? tr(', {0} kcal', num(m.kcal)) : ''}`}
            right={
              <Row style={{ gap: 0 }}>
                <IconButton
                  icon={favorites.includes(m.name) ? 'starOn' : 'star'} color={favorites.includes(m.name) ? c.gold : undefined}
                  label={favorites.includes(m.name) ? tr('Retirer des favoris') : tr('Ajouter aux favoris')} onPress={() => toggleFavoriteMeal(m.name)}
                />
                <IconButton icon="trash" label={tr('Supprimer {0}', savedName(m.name))} onPress={() => deleteMeal(m.id)} />
              </Row>
            }
          />
        ))}
        {list.length ? null : <Txt c="muted">{tr('Rien de noté. Pas besoin de tout compter : quelques repas suffisent pour voir où tu en es.')}</Txt>}
      </Card>

      <Card>
        <ListRow title={tr('Mon repère de protéines')} subtitle={proteinGoal ? tr('{0} par jour', plural(proteinGoal, 'gramme')) : tr('Pas encore choisi')} onPress={() => router.push('/protein')} />
        <Row>
          <Txt style={{ flex: 1 }}>{tr('Afficher les calories')}</Txt>
          <Switch accessibilityLabel={tr('Afficher les calories')} value={showKcal} onValueChange={(v) => updateFood({ showKcal: v })} trackColor={{ true: c.accent }} />
        </Row>
        <Txt v="small" c="muted">
          {tr('Tes repas restent sur ce téléphone. Aliments : USDA FoodData Central. Produits scannés : Open Food Facts, une base remplie par ses membres.')}
        </Txt>
      </Card>
    </Page>
  );
}
