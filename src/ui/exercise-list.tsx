import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';

import {
  EQUIPMENTS, searchExercises, ZONES, type Equipment, type Exercise, type Zone,
} from '@/data/catalog';
import { tr } from '@/i18n';
import { plural } from '@/lib/format';
import { useStore } from '@/store/store';

import { BrandBar } from './brand';
import { ExerciseThumb } from './exercise-visual';
import { Icon } from './icons';
import { Chip, Txt } from './kit';
import { FONT, MAX_WIDTH, useColors } from './theme';

type Kind = 'machine' | 'libre' | null;

export function ExerciseList({
  onPress, selected, top = 0, title,
}: { onPress: (e: Exercise) => void; selected?: string[]; top?: number; title?: string }) {
  const c = useColors();
  const favorites = useStore((s) => s.favorites);
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState<Zone | null>(null);
  const [equipment, setEquipment] = useState<Equipment | null>(null);
  const [kind, setKind] = useState<Kind>(null);
  const [onlyFav, setOnlyFav] = useState(false);

  const list = useMemo(
    () => searchExercises({ query, zone, equipment, kind, favorites: onlyFav ? favorites : null }),
    [query, zone, equipment, kind, onlyFav, favorites],
  );
  const pickKind = (k: Kind) => {
    setKind(kind === k ? null : k);
    setEquipment(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: top }}>
      <View style={{ width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', gap: 10, paddingTop: 12 }}>
        {title ? (
          <View style={{ paddingHorizontal: 16, gap: 10 }}>
            <BrandBar />
            <Txt v="title">{title}</Txt>
          </View>
        ) : null}
        <View
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingHorizontal: 12,
            backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.line,
          }}>
          <Icon name="search" size={20} color={c.muted} />
          <TextInput
            accessibilityLabel={tr('Rechercher un exercice')} placeholder={tr('Développé couché, squat, dos…')}
            placeholderTextColor={c.muted} value={query} onChangeText={setQuery} autoCorrect={false}
            clearButtonMode="while-editing" style={{ flex: 1, height: 46, fontFamily: FONT.regular, fontSize: 16, color: c.text }}
          />
        </View>
        <Chips>
          <Chip label={tr('Favoris')} on={onlyFav} onPress={() => setOnlyFav(!onlyFav)} />
          <Chip label={tr('Avec machine')} on={kind === 'machine'} onPress={() => pickKind('machine')} />
          <Chip label={tr('Sans machine')} on={kind === 'libre'} onPress={() => pickKind('libre')} />
          {(Object.keys(EQUIPMENTS) as Equipment[]).map((e) => (
            <Chip
              key={e} label={EQUIPMENTS[e]} on={equipment === e}
              onPress={() => {
                setEquipment(equipment === e ? null : e);
                setKind(null);
              }}
            />
          ))}
        </Chips>
        <Chips>
          {(Object.keys(ZONES) as Zone[]).map((z) => (
            <Chip key={z} label={ZONES[z]} on={zone === z} onPress={() => setZone(zone === z ? null : z)} />
          ))}
        </Chips>
      </View>
      <FlatList
        data={list} keyExtractor={(e) => e.id} keyboardShouldPersistTaps="handled" initialNumToRender={14}
        contentContainerStyle={{ padding: 16, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}
        ListHeaderComponent={
          <Txt v="small" c="muted" style={{ marginBottom: 8 }}>{plural(list.length, 'exercice')}</Txt>
        }
        ListEmptyComponent={
          <Txt c="muted">
            {onlyFav && !favorites.length
              ? tr('Touche l’étoile sur la fiche d’un exercice pour le retrouver ici.')
              : tr('Aucun exercice ne correspond. Retire un filtre ou essaie un autre mot.')}
          </Txt>
        }
        renderItem={({ item }) => {
          const on = selected?.includes(item.id);
          return (
            <Pressable
              accessibilityRole="button" accessibilityState={selected ? { selected: on } : undefined}
              onPress={() => onPress(item)}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, paddingVertical: 8,
                marginBottom: 6, borderRadius: 12, borderWidth: 2, opacity: pressed ? 0.6 : 1,
                backgroundColor: c.surface, borderColor: on ? c.accent : c.surface,
              })}>
              <ExerciseThumb exercise={item} />
              <View style={{ flex: 1 }}>
                <Txt v="strong">{item.name}</Txt>
                <Txt v="small" c="muted">{ZONES[item.zone]}, {EQUIPMENTS[item.equipment].toLowerCase()}</Txt>
              </View>
              {selected ? (
                <Icon name={on ? 'check' : 'plus'} size={22} color={on ? c.accent : c.muted} />
              ) : favorites.includes(item.id) ? (
                <Icon name="starOn" size={18} color={c.gold} />
              ) : null}
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const Chips = ({ children }: { children: React.ReactNode }) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
    {children}
  </ScrollView>
);
