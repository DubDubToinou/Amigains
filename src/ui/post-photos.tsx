import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tr } from '@/i18n';

import { IconButton, Txt } from './kit';

type Photo = { path: string; url: string };

/** Photos d'une publication : on glisse de l'une à l'autre, on touche pour voir en entier. */
export function PostPhotos({ photos, author }: { photos: Photo[]; author: string }) {
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ borderRadius: 12, overflow: 'hidden', aspectRatio: 4 / 5 }}>
      <Slides photos={photos} width={width} onPage={setPage} render={(p, i) => (
        <Pressable accessibilityRole="imagebutton" accessibilityLabel={label(author, i, photos.length)} onPress={() => setOpen(i)} style={{ flex: 1 }}>
          <Image source={{ uri: p.url, cacheKey: p.path }} style={{ flex: 1 }} contentFit="cover" />
        </Pressable>
      )} />
      {photos.length > 1 ? <Counter page={page} total={photos.length} /> : null}
      {open === null ? null : <Viewer photos={photos} author={author} start={open} onClose={() => setOpen(null)} />}
    </View>
  );
}

const label = (author: string, i: number, total: number) =>
  total > 1 ? tr('Photo {0} sur {1} publiée par {2}', i + 1, total, author) : tr('Photo publiée par {0}', author);

function Slides({ photos, width, start = 0, onPage, render }: {
  photos: Photo[]; width: number; start?: number; onPage: (i: number) => void; render: (p: Photo, i: number) => ReactNode;
}) {
  if (!width) return null;
  return (
    <ScrollView
      horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEnabled={photos.length > 1} style={{ flex: 1 }}
      contentOffset={{ x: start * width, y: 0 }} scrollEventThrottle={32}
      onScroll={(e) => onPage(Math.min(photos.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.x / width))))}>
      {photos.map((p, i) => <View key={p.path} style={{ width, height: '100%' }}>{render(p, i)}</View>)}
    </ScrollView>
  );
}

const Counter = ({ page, total }: { page: number; total: number }) => (
  <View pointerEvents="none" style={{ position: 'absolute', top: 10, right: 10, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 3, backgroundColor: 'rgba(6,20,14,0.72)' }}>
    <Txt v="label" style={{ color: '#FFFFFF' }}>{page + 1}/{total}</Txt>
  </View>
);

function Viewer({ photos, author, start, onClose }: { photos: Photo[]; author: string; start: number; onClose: () => void }) {
  const inset = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(start);
  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#06140E', paddingTop: inset.top, paddingBottom: inset.bottom }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, minHeight: 52 }}>
          <Txt v="label" style={{ color: '#FFFFFF' }}>{photos.length > 1 ? `${page + 1}/${photos.length}` : ''}</Txt>
          <IconButton icon="close" color="#FFFFFF" label={tr('Fermer')} onPress={onClose} />
        </View>
        <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          <Slides photos={photos} width={width} start={start} onPage={setPage} render={(p, i) => (
            <Image source={{ uri: p.url, cacheKey: p.path }} style={{ flex: 1 }} contentFit="contain" accessibilityLabel={label(author, i, photos.length)} />
          )} />
        </View>
      </View>
    </Modal>
  );
}
