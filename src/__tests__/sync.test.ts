/// <reference types="node" />
import { readFileSync } from 'fs';
import { join } from 'path';

import { DEFAULT_LOOK, type Look } from '@/data/avatar';
import { TERMS, TERMS_VERSION } from '@/data/terms';
import { syncBackup } from '@/lib/backup-sync';
import { syncFace } from '@/lib/looks';
import { hasAccepted, syncTerms } from '@/lib/terms';
import * as store from '@/store/store';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('@/lib/auth', () => ({ getAuth: () => ({ ready: true, session: { user: { id: 'moi' } } }), onAuth: () => () => {}, useAuth: () => ({}) }));

type Row = Record<string, unknown>;
const mockTables: Record<string, Row | null> = { backups: null, avatars: null, terms_acceptances: null };
/** Appelé juste avant une écriture, pour jouer un autre téléphone plus rapide. */
let mockRival: (() => void) | null = null;
jest.mock('@/lib/supabase', () => {
  const from = (table: string) => {
    let write: { row: Row; kind: 'upsert' | 'update'; skip?: boolean } | null = null;
    const where: Row = {};
    const run = () => {
      if (!write) return { data: mockTables[table], error: null };
      mockRival?.();
      const now = mockTables[table];
      if (write.kind === 'update' && (!now || Object.entries(where).some(([k, v]) => now[k] !== v))) return { data: [], error: null };
      if (write.kind === 'upsert' && write.skip && now) return { data: [], error: null };
      mockTables[table] = { ...now, ...JSON.parse(JSON.stringify(write.row)) };
      return { data: [mockTables[table]], error: null };
    };
    const q = {
      select: () => q, maybeSingle: async () => run(),
      eq: (k: string, v: unknown) => { where[k] = v; return q; },
      update: (row: Row) => { write = { row, kind: 'update' }; return q; },
      upsert: (row: Row, o?: { ignoreDuplicates: boolean }) => { write = { row, kind: 'upsert', skip: o?.ignoreDuplicates }; return q; },
      then: (ok: (x: unknown) => unknown) => Promise.resolve(run()).then(ok),
    };
    return q;
  };
  return { supabase: { from, storage: { from: () => ({ list: async () => ({ data: [] }) }) } } };
});

const routine = (id: string) => ({ id, name: id, exercises: [] });
const names = () => store.getState().routines.map((r) => r.id).sort();
const onlineNames = () => (mockTables.backups!.data as { routines: { id: string }[] }).routines.map((r) => r.id).sort();

beforeAll(store.loadStore);
beforeEach(async () => {
  await store.eraseAll();
  Object.assign(mockTables, { backups: null, avatars: null, terms_acceptances: null });
  mockRival = null;
  store.acceptTerms(TERMS_VERSION, null);
  store.attachAccount('moi');
});

test('envoi, puis nouvelle installation', async () => {
  store.saveRoutine(routine('a'));
  await syncBackup();
  expect(mockTables.backups).toMatchObject({ user_id: 'moi', version: 1 });
  await syncBackup();
  expect(mockTables.backups!.version).toBe(1); // Rien de nouveau : rien n'est renvoyé.
  await store.eraseAll();
  store.attachAccount('moi');
  await syncBackup();
  expect(names()).toEqual([]); // Pas d'échange avant l'accord.
  store.acceptTerms(TERMS_VERSION, 'moi');
  await syncBackup();
  expect(names()).toEqual(['a']);
  expect(mockTables.backups!.version).toBe(1);
});

test('un autre téléphone écrit pendant l’envoi : rien n’est perdu', async () => {
  store.saveRoutine(routine('a'));
  await syncBackup();
  store.saveRoutine(routine('b'));
  mockRival = () => {
    mockRival = null;
    const row = mockTables.backups!;
    mockTables.backups = { ...row, version: 2, data: { ...(row.data as Row), routines: [routine('a'), routine('c')] } };
  };
  await syncBackup();
  expect(names()).toEqual(['a', 'b', 'c']);
  expect(onlineNames()).toEqual(['a', 'b', 'c']);
  expect(mockTables.backups!.version).toBe(3);
});

test('l’accord part en ligne, et se retrouve sur un nouveau téléphone', async () => {
  await syncTerms();
  expect(mockTables.terms_acceptances).toEqual({ version: TERMS_VERSION });
  expect(store.getState().terms!.sent).toBe(true);
  await store.eraseAll();
  store.attachAccount('moi');
  expect(hasAccepted(store.getState(), 'moi')).toBe(false);
  await syncTerms();
  expect(hasAccepted(store.getState(), 'moi')).toBe(true);
});

test('l’accord d’une personne ne vaut pas pour une autre', () => {
  store.attachAccount('autre');
  expect(hasAccepted(store.getState(), 'autre')).toBe(false);
  // Revenir sur le même compte après avoir coché la case à la connexion.
  store.acceptTerms(TERMS_VERSION, null);
  store.attachAccount('autre');
  expect(hasAccepted(store.getState(), 'autre')).toBe(true);
});

test.each([['fr', 'conditions.html'], ['en', 'en/terms.html']] as const)('le site montre les mêmes conditions que l’app : %s', (lang, file) => {
  const page = readFileSync(join(__dirname, '../../site', file), 'utf8').replace(/<a href="mailto[^>]*>([^<]*)<\/a>/g, '$1').replace(/\u00a0/g, ' ').replace(/&gt;/g, '>');
  const t = TERMS[lang];
  const texts = [t.updated, t.intro, ...t.sections.flatMap((s) => [s.title, ...s.text, ...(s.list ?? [])])];
  expect(texts.filter((x) => !page.includes(`>${x}<`))).toEqual([]);
  expect(TERMS.en.sections.map((s) => [s.text.length, s.list?.length])).toEqual(TERMS.fr.sections.map((s) => [s.text.length, s.list?.length]));
});

const crown: Look = { ...DEFAULT_LOOK, head: 'couronne' };
test('l’avatar du compte passe avant celui de la première ouverture', async () => {
  await store.eraseAll();
  store.saveLook(DEFAULT_LOOK, []);
  store.attachAccount('moi');
  mockTables.avatars = { kind: 'avatar', look: crown, photo: null, is_public: true };
  await syncFace();
  expect(store.getState()).toMatchObject({ look: crown, faceDirty: false, faceFirst: false });
  store.saveLook(DEFAULT_LOOK, []);
  await syncFace();
  expect(mockTables.avatars!.look).toEqual(DEFAULT_LOOK);
});

test('sans avatar en ligne, celui de la première ouverture part', async () => {
  await store.eraseAll();
  store.saveLook(crown, []);
  store.attachAccount('moi');
  await syncFace();
  expect(mockTables.avatars).toMatchObject({ user_id: 'moi', look: crown });
  expect(store.getState()).toMatchObject({ look: crown, faceDirty: false, faceFirst: false });
});
