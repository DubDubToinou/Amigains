import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Switch, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DEFAULT_LOOK, type AvatarItem, type AvatarSlot, type Look } from '@/data/avatar';
import { useAuth } from '@/lib/auth';
import { itemsOf, owns, shuffle, totalOf, unpaid } from '@/lib/avatar';
import { num, plural } from '@/lib/format';
import { saveLook, setLookPublic, useStore } from '@/store/store';
import { AvatarArt, AvatarStage, type Crop } from '@/ui/avatar';
import { confirm } from '@/ui/dialogs';
import { useProgress } from '@/ui/hooks';
import { Icon } from '@/ui/icons';
import { Button, Card, Chip, ListRow, Row, Txt } from '@/ui/kit';
import { MAX_WIDTH, useColors } from '@/ui/theme';

type Section = { slot: AvatarSlot; title: string; crop?: Crop };
const TABS: { id: string; label: string; sections: Section[] }[] = [
  { id: 'corps', label: 'Corps', sections: [{ slot: 'build', title: 'Musculature', crop: 'corps' }, { slot: 'shape', title: 'Silhouette', crop: 'corps' }, { slot: 'skin', title: 'Peau' }] },
  { id: 'cheveux', label: 'Cheveux', sections: [{ slot: 'hairColor', title: 'Couleur' }, { slot: 'hair', title: 'Coiffure', crop: 'visage' }] },
  { id: 'visage', label: 'Visage', sections: [{ slot: 'beard', title: 'Barbe', crop: 'visage' }, { slot: 'eyes', title: 'Yeux' }, { slot: 'mood', title: 'Expression', crop: 'visage' }, { slot: 'glasses', title: 'Lunettes', crop: 'visage' }] },
  { id: 'haut', label: 'Haut', sections: [{ slot: 'topColor', title: 'Couleur du haut' }, { slot: 'top', title: 'Haut', crop: 'haut' }] },
  { id: 'bas', label: 'Bas', sections: [{ slot: 'bottomColor', title: 'Couleur du bas' }, { slot: 'bottom', title: 'Bas', crop: 'bas' }, { slot: 'shoesColor', title: 'Couleur des chaussures' }, { slot: 'shoes', title: 'Chaussures', crop: 'pieds' }] },
  { id: 'accessoires', label: 'Accessoires', sections: [{ slot: 'head', title: 'Sur la tête', crop: 'visage' }, { slot: 'headColor', title: 'Couleur du couvre-chef' }, { slot: 'extra', title: 'En plus', crop: 'corps' }] },
  { id: 'decor', label: 'Décor', sections: [{ slot: 'decor', title: 'Décor', crop: 'corps' }] },
];
const RATIO: Record<Crop, number> = { corps: 0.72, visage: 1, haut: 1, bas: 0.86, pieds: 1.45 };

export default function AvatarScreen() {
  const c = useColors();
  const inset = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { session } = useAuth();
  const { coins } = useProgress();
  const saved = useStore((s) => s.look);
  const purchases = useStore((s) => s.purchases);
  const isPublic = useStore((s) => s.lookPublic);
  const [draft, setDraft] = useState<Look | null>(null);
  const [tab, setTab] = useState(TABS[0].id);
  // Tant que rien n'est touché, on suit l'avatar enregistré : il peut arriver du compte après l'ouverture.
  const look = draft ?? saved ?? DEFAULT_LOOK;
  const toPay = unpaid(look, purchases);
  const total = totalOf(toPay);
  const missing = total - coins;

  const save = async () => {
    if (total && !(await confirm(
      toPay.length === 1 ? `Acheter « ${toPay[0].item.name} » ?` : `Acheter ${toPay.length} articles ?`,
      `${toPay.length > 1 ? `${toPay.map((x) => x.item.name).join(', ')}. ` : ''}${num(total)} jetons. Il t’en restera ${num(coins - total)}.`, 'Acheter',
    ))) return;
    saveLook(look, toPay);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 12, gap: 10 }}>
        <View>
          <AvatarStage look={look} height={Math.max(200, Math.min(340, height * 0.36))} label="Aperçu de mon avatar" />
          <Row style={{ position: 'absolute', top: 10, right: 10, gap: 4, backgroundColor: c.surface, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5 }}>
            <Icon name="coin" size={18} color={c.gold} />
            <Txt v="strong" c="gold" accessibilityLabel={plural(coins, 'jeton')}>{num(coins)}</Txt>
          </Row>
          <Pressable
            accessibilityRole="button" accessibilityLabel="Tenue au hasard" onPress={() => setDraft(shuffle(look, purchases))}
            style={({ pressed }) => ({ position: 'absolute', bottom: 10, right: 10, width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, opacity: pressed ? 0.6 : 1 })}>
            <Icon name="shuffle" size={22} color={c.accent} />
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
          {TABS.map((t) => <Chip key={t.id} label={t.label} on={t.id === tab} onPress={() => setTab(t.id)} />)}
        </ScrollView>
      </View>
      {/* `key` : chaque onglet s'ouvre en haut. */}
      <ScrollView key={tab} contentContainerStyle={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', padding: 16, gap: 14 }}>
        {TABS.find((t) => t.id === tab)!.sections.map((s) => (
          <View key={s.slot} style={{ gap: 10 }}>
            <Txt v="heading">{s.title}</Txt>
            <Choices scroll={!s.crop}>
              {itemsOf(s.slot).map((item) => (
                <Option
                  key={item.id} item={item} crop={s.crop} look={{ ...look, [s.slot]: item.id }} on={look[s.slot] === item.id} decor={s.slot === 'decor'}
                  owned={owns(purchases, s.slot, item)} onPress={() => setDraft({ ...look, [s.slot]: item.id })}
                />
              ))}
            </Choices>
          </View>
        ))}
        {session ? (
          <Card style={{ paddingVertical: 8 }}>
            <ListRow
              title="Avatar visible par tous" subtitle={isPublic ? 'Toute la communauté peut le voir' : 'Seuls tes amis le voient, les autres voient ton initiale'}
              right={<Switch accessibilityLabel="Avatar visible par tous" value={isPublic} onValueChange={setLookPublic} trackColor={{ true: c.accent }} />}
            />
          </Card>
        ) : null}
        <Txt v="small" c="muted">Essaie tout ce que tu veux : tu ne paies qu’en enregistrant. Une couleur achetée sert pour tous tes vêtements. Ta carrure se choisit librement, elle ne suit ni ton poids ni tes mesures.</Txt>
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderColor: c.line, backgroundColor: c.surface, paddingHorizontal: 16, paddingTop: 12, paddingBottom: inset.bottom + 12 }}>
        <View style={{ width: '100%', maxWidth: MAX_WIDTH - 32, alignSelf: 'center' }}>
          <Button
            icon={total ? 'bag' : 'check'} onPress={save} disabled={missing > 0}
            label={missing > 0 ? `Encore ${plural(missing, 'jeton')} pour cette tenue` : total ? `Acheter et enregistrer, ${num(total)} jetons` : 'Enregistrer'}
          />
        </View>
      </View>
    </View>
  );
}

/** Miniatures en grille ; couleurs sur une seule ligne qui défile, pour garder les vêtements à l'écran. */
function Choices({ scroll, children }: { scroll: boolean; children: ReactNode }) {
  if (!scroll) return <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{children}</View>;
  return (
    <ScrollView
      horizontal accessibilityRole="radiogroup" showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
      {children}
    </ScrollView>
  );
}

/** Un choix : pastille de couleur, ou miniature de l'avatar qui le porte. */
function Option({ item, look, crop, on, owned, decor, onPress }: {
  item: AvatarItem; look: Look; crop?: Crop; on: boolean; owned: boolean; decor: boolean; onPress: () => void;
}) {
  const c = useColors();
  const price = owned ? null : (
    <Row style={{ gap: 3 }}>
      <Icon name="coin" size={14} color={c.gold} />
      <Txt v="label" c="gold">{num(item.price)}</Txt>
    </Row>
  );
  const a11y = {
    accessibilityRole: 'radio' as const, accessibilityState: { checked: on },
    accessibilityLabel: owned ? item.name : `${item.name}, ${num(item.price)} jetons`, onPress,
  };
  if (!crop)
    return (
      <Pressable {...a11y} style={{ alignItems: 'center', gap: 3, minWidth: 50 }}>
        <View style={{ width: 50, height: 50, borderRadius: 25, borderWidth: 3, borderColor: on ? c.accent : 'transparent', padding: 3 }}>
          <View style={{ flex: 1, borderRadius: 20, backgroundColor: item.color, borderWidth: 1, borderColor: c.line }} />
        </View>
        {price}
      </Pressable>
    );
  return (
    <Pressable
      {...a11y}
      style={{ width: '31%', borderRadius: 14, borderWidth: 3, borderColor: on ? c.accent : 'transparent', backgroundColor: c.surface, overflow: 'hidden' }}>
      <View style={{ aspectRatio: RATIO[crop], backgroundColor: decor ? item.color : '#DCEBE3' }}>
        <AvatarArt look={look} crop={crop} decor={decor} />
      </View>
      <View style={{ alignItems: 'center', paddingVertical: 7, paddingHorizontal: 4, minHeight: 34 }}>
        <Txt v="label" style={{ textAlign: 'center' }}>{item.name}</Txt>
        {price}
      </View>
    </Pressable>
  );
}
