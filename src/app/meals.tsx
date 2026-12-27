import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';

import type { Food } from '@/data/foods';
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
      <Txt v="title">Tes repas</Txt>
      <GlossCard>
        <Row style={{ alignItems: 'flex-start' }}>
          <Figure gloss value={`${num(eaten)} g`} label="de protéines aujourd’hui" />
          {proteinGoal ? <Figure gloss value={eaten >= proteinGoal ? 'Atteint' : `${num(proteinGoal - eaten)} g`} label={eaten >= proteinGoal ? 'ton repère' : 'pour ton repère'} /> : null}
          {showKcal ? <Figure gloss value={num(kcal)} label="kcal notées" /> : null}
        </Row>
        {proteinGoal ? <Meter ratio={eaten / proteinGoal} color={c.goldFill} label="Protéines du jour" /> : null}
      </GlossCard>

      {ideas.length ? (
        <Card>
          <Txt v="heading">En un geste</Txt>
          {ideas.map((x) => (
            <ListRow
              key={x.name} title={x.name} subtitle={`${x.why}, ${num(x.protein)} g`}
              right={<Button kind="plain" label="Ajouter" style={{ minHeight: 40, paddingVertical: 6 }} onPress={() => addMeal(x)} />}
            />
          ))}
        </Card>
      ) : null}

      <Card>
        <Txt v="heading">Ajouter : {slot.name.toLowerCase()}</Txt>
        {food ? (
          <>
            <ListRow title={food.name} subtitle="Toucher pour changer" onPress={() => setFood(null)} />
            <Field label="Quantité (g)" keyboardType="number-pad" value={grams} onChangeText={setGrams} maxLength={4} />
            {part ? <Txt v="strong">{num(part.protein)} g de protéines{showKcal && part.kcal !== null ? `, ${num(part.kcal)} kcal` : ''}</Txt> : null}
            <Button
              label="Ajouter" disabled={!part}
              onPress={() => {
                if (!part) return;
                addMeal({ name: `${food.name}, ${num(n!)} g`, ...part });
                setFood(null);
              }}
            />
          </>
        ) : (
          <>
            <Field label="Chercher un aliment" placeholder="Poulet, lentilles, yaourt" value={query} onChangeText={setQuery} autoCorrect={false} />
            {found.map((x) => (
              <ListRow key={x.name} title={x.name} subtitle={`${num(x.portion)} g, ${x.unit} : ${num(Math.round(forGrams(x, x.portion).protein))} g de protéines`} onPress={() => pick(x)} />
            ))}
            {query.trim() && !found.length ? <Txt c="muted">Pas dans la liste. Scanne le produit ou note-le à la main.</Txt> : null}
            <Row>
              <Button kind="plain" icon="barcode" label="Scanner" style={{ flex: 1 }} onPress={() => router.push('/scan')} />
              <Button kind="plain" icon="plus" label="À la main" style={{ flex: 1 }} onPress={() => setFree({ ...free, open: !free.open })} />
            </Row>
          </>
        )}
        {free.open && !food ? (
          <View style={{ gap: 12 }}>
            <Field label="Mon plat" placeholder="Bowl saumon et avocat" value={free.name} onChangeText={(name) => setFree({ ...free, name })} maxLength={60} />
            <Field label="Protéines (g)" keyboardType="decimal-pad" value={free.protein} onChangeText={(protein) => setFree({ ...free, protein })} maxLength={5} />
            {showKcal ? <Field label="Calories (facultatif)" keyboardType="number-pad" value={free.kcal} onChangeText={(k) => setFree({ ...free, kcal: k })} maxLength={5} /> : null}
            <Button
              label="Ajouter ce plat"
              onPress={() => {
                const protein = parseNum(free.protein);
                if (!free.name.trim() || protein === null || protein > 300) return notice('Il manque une information', 'Donne un nom et une quantité de protéines entre 0 et 300 g.');
                addMeal({ name: free.name.trim(), protein, kcal: parseNum(free.kcal) });
                setFree({ open: false, name: '', protein: '', kcal: '' });
              }}
            />
          </View>
        ) : null}
      </Card>

      <Card>
        <Txt v="heading">Aujourd’hui</Txt>
        {list.map((m) => (
          <ListRow
            key={m.id} title={m.name} left={<Disc icon="meal" />}
            subtitle={`${slotOf(m.at).name}, ${num(m.protein)} g${showKcal && m.kcal !== null ? `, ${num(m.kcal)} kcal` : ''}`}
            right={
              <Row style={{ gap: 0 }}>
                <IconButton
                  icon={favorites.includes(m.name) ? 'starOn' : 'star'} color={favorites.includes(m.name) ? c.gold : undefined}
                  label={favorites.includes(m.name) ? 'Retirer des favoris' : 'Ajouter aux favoris'} onPress={() => toggleFavoriteMeal(m.name)}
                />
                <IconButton icon="trash" label={`Supprimer ${m.name}`} onPress={() => deleteMeal(m.id)} />
              </Row>
            }
          />
        ))}
        {list.length ? null : <Txt c="muted">Rien de noté. Pas besoin de tout compter : quelques repas suffisent pour voir où tu en es.</Txt>}
      </Card>

      <Card>
        <ListRow title="Mon repère de protéines" subtitle={proteinGoal ? `${plural(proteinGoal, 'gramme')} par jour` : 'Pas encore choisi'} onPress={() => router.push('/protein')} />
        <Row>
          <Txt style={{ flex: 1 }}>Afficher les calories</Txt>
          <Switch accessibilityLabel="Afficher les calories" value={showKcal} onValueChange={(v) => updateFood({ showKcal: v })} trackColor={{ true: c.accent }} />
        </Row>
        <Txt v="small" c="muted">
          Tes repas restent sur ce téléphone. Aliments : USDA FoodData Central. Produits scannés : Open Food Facts, une base remplie par ses membres.
        </Txt>
      </Card>
    </Page>
  );
}
