import { threads, type Comment } from '@/lib/community';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const c = (id: string, parent_id: string | null = null): Comment => ({
  id, parent_id, body: id, gold: false, created_at: '2026-12-27T10:00:00Z', likes: 0, liked: false, hidden: false,
  author: { id: 'p', username: 'p', display_name: 'P' },
});

test('les réponses se rangent sous leur commentaire, dans l’ordre reçu', () => {
  const t = threads([c('a'), c('b'), c('a1', 'a'), c('b1', 'b'), c('a2', 'a')]);
  expect(t.map((x) => [x.comment.id, x.replies.map((r) => r.id)])).toEqual([['a', ['a1', 'a2']], ['b', ['b1']]]);
});

test('une réponse à un commentaire masqué reste visible', () => {
  expect(threads([c('x1', 'masque')]).map((x) => x.comment.id)).toEqual(['x1']);
});
