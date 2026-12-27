import { router } from 'expo-router';
import { View } from 'react-native';

import { MAX_SHIELDS, PREMIUM_PLATES, SHOP } from '@/lib/economy';
import { num, plural } from '@/lib/format';
import { usePremium } from '@/lib/premium';
import { buy, updateSettings, useStore } from '@/store/store';
import { AvatarFace } from '@/ui/avatar';
import { WeekBar } from '@/ui/barbell';
import { Disc, Info } from '@/ui/blocks';
import { confirm } from '@/ui/dialogs';
import { useProgress } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, GlossCard, ListRow, Page, Row, Txt } from '@/ui/kit';
import { openPremium, PremiumWeek } from '@/ui/premium';
import { useColors } from '@/ui/theme';

function Price({ n }: { n: number }) {
  const c = useColors();
  return (
    <Row style={{ gap: 4 }}>
      <Icon name="coin" size={18} color={c.gold} />
      <Txt v="strong" c="gold">{num(n)}</Txt>
    </Row>
  );
}

export default function Shop() {
  const c = useColors();
  const p = useProgress();
  const { locked, onSale } = usePremium();
  const purchases = useStore((s) => s.purchases);
  const equipped = useStore((s) => s.settings.plates);
  const look = useStore((s) => s.look);
  const shield = SHOP.find((x) => x.kind === 'bouclier')!;
  const skins = [{ id: 'or', name: 'Disques d’or', price: 0 }, ...SHOP.filter((x) => x.kind === 'disques'), ...(onSale ? PREMIUM_PLATES.map((x) => ({ ...x, price: 0 })) : [])];
  const reserved = (id: string) => PREMIUM_PLATES.some((x) => x.id === id);
  const owned = (id: string) => id === 'or' || (reserved(id) ? !locked : purchases.some((x) => x.item === id));

  const pay = async (id: string, name: string, price: number) => {
    if (await confirm(`Acheter ${name.toLowerCase()} ?`, `${num(price)} jetons. Il t’en restera ${num(p.coins - price)}.`, 'Acheter')) {
      buy(id, price);
      return true;
    }
    return false;
  };

  return (
    <Page>
      <Row style={{ justifyContent: 'space-between' }}>
        <Txt v="title">La boutique</Txt>
        <Price n={p.coins} />
      </Row>
      <GlossCard>
        <Row>
          <Icon name="shield" size={44} color={c.onGloss} />
          <View style={{ flex: 1 }}>
            <Txt v="heading" c="onGloss">{shield.name}</Txt>
            <Txt c="onGlossMuted">{shield.hint}. {p.shields ? `Tu en as ${num(p.shields)}.` : ''}</Txt>
          </View>
        </Row>
        <Button
          kind="plain" disabled={p.coins < shield.price || p.shields >= MAX_SHIELDS}
          label={p.shields >= MAX_SHIELDS ? `${MAX_SHIELDS} au maximum` : p.coins < shield.price ? `Encore ${plural(shield.price - p.coins, 'jeton')}` : `Acheter, ${num(shield.price)} jetons`}
          onPress={() => pay(shield.id, shield.name, shield.price)}
        />
      </GlossCard>
      <Card style={{ paddingVertical: 8 }}>
        <ListRow
          title="Mon avatar" subtitle="Coiffures, tenues, accessoires et décors" onPress={() => router.push('/avatar')}
          left={look ? <AvatarFace look={look} size={44} /> : <Disc icon="profile" />}
        />
      </Card>
      <PremiumWeek />
      <Txt v="heading">Tes disques</Txt>
      {skins.map((x) => (
        <Card key={x.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt v="strong" style={{ flex: 1 }}>{x.name}</Txt>
            {reserved(x.id) ? <Txt v="label" c="gold">Premium</Txt> : owned(x.id) ? null : <Price n={x.price} />}
          </Row>
          <View style={{ height: 52, justifyContent: 'center', overflow: 'hidden' }}>
            <View style={{ transform: [{ scale: 0.68 }], marginHorizontal: '-16%' }}><WeekBar done={6} target={6} skin={x.id} /></View>
          </View>
          {equipped === x.id && owned(x.id) ? (
            <Row style={{ minHeight: 50, justifyContent: 'center' }}>
              <Icon name="check" color={c.accent} />
              <Txt v="strong" c="accent">Sur ta barre</Txt>
            </Row>
          ) : owned(x.id) ? (
            <Button kind="plain" label="Mettre sur ma barre" onPress={() => updateSettings({ plates: x.id })} />
          ) : reserved(x.id) ? (
            <Button kind="plain" label="Découvrir Premium" onPress={openPremium} />
          ) : (
            <Button
              kind="plain" disabled={p.coins < x.price} label={p.coins < x.price ? `Encore ${plural(x.price - p.coins, 'jeton')}` : 'Acheter'}
              onPress={async () => { if (await pay(x.id, x.name, x.price)) updateSettings({ plates: x.id }); }}
            />
          )}
        </Card>
      ))}
      <Info icon="heart" title="Un encouragement en or, 30 jetons" text="Sous la publication d’un ami, choisis « En or » avant d’envoyer ton commentaire. Il reste en haut." />
      <Txt v="small" c="muted" style={{ textAlign: 'center' }}>Les jetons ne s’achètent pas et ne se convertissent pas en argent. Ils se gagnent à l’entraînement.</Txt>
    </Page>
  );
}
