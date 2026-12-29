/// <reference types="node" />
import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import ts from 'typescript';

import { AVATAR, SLOTS } from '@/data/avatar';
import { EXERCISES, EQUIPMENTS, exerciseName, getExercise, searchExercises, ZONES } from '@/data/catalog';
import english from '@/data/exercises.en.json';
import { FOODS } from '@/data/foods';
import { PROGRAMS } from '@/data/programs';
import { agree, inFrench, localized, pickLanguage, savedName, setLanguage, tr } from '@/i18n';
import { EN, EN_PLURALS } from '@/i18n/en';
import { searchFoods } from '@/lib/food';
import { dateLabel, num, parseNum, plural } from '@/lib/format';
import { timeLabel } from '@/lib/schedule';
import { shareable, translateShared } from '@/lib/share';

import { three, workout } from './helpers';

const SRC = join(__dirname, '..');
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
    f.isDirectory() ? (/__tests__|i18n/.test(f.name) ? [] : files(join(dir, f.name))) : /\.tsx?$/.test(f.name) ? [join(dir, f.name)] : [],
  );

/** Textes passés à `tr`, `plural` et `localized` dans le code, et textes français oubliés dans l'interface. */
function scan() {
  const texts = new Map<string, string>();
  const words = new Map<string, string>();
  const forgotten: string[] = [];
  for (const file of files(SRC)) {
    const where = relative(SRC, file);
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const strings = (node: ts.Node, keys: string[] | null, name: string | null) => {
      if (ts.isStringLiteralLike(node)) {
        if (node.text && (!keys || (name && keys.includes(name)))) texts.set(node.text, where);
      } else if (ts.isSatisfiesExpression(node)) strings(node.expression, keys, name);
      else if (ts.isPropertyAssignment(node)) strings(node.initializer, keys, node.name.getText().replace(/['"]/g, ''));
      else if (ts.isObjectLiteralExpression(node) || ts.isArrayLiteralExpression(node)) ts.forEachChild(node, (x) => strings(x, keys, null));
      // Petites fonctions de `localized` : zone(id, label, …), auto(id, label, …), f(name, …, unit).
      else if (ts.isCallExpression(node)) {
        const args = node.arguments.filter(ts.isStringLiteralLike);
        const label = args[1];
        if (label) texts.set(label.text, where);
      }
    };
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node)) {
        const [first, second] = node.arguments;
        const called = node.expression.getText();
        if (called === 'tr' && first && ts.isStringLiteralLike(first)) texts.set(first.text, where);
        if (called === 'plural' && second && ts.isStringLiteralLike(second)) words.set(second.text, where);
        if (called === 'localized') strings(first, second && ts.isArrayLiteralExpression(second) ? second.elements.map((x) => (x as ts.StringLiteral).text) : null, null);
      }
      if (ts.isJsxText(node) && /[à-ÿ’]|[a-z]{2,} [a-z]{2,}/i.test(node.text)) forgotten.push(`${where} : ${node.text.trim()}`);
      if (ts.isJsxAttribute(node) && /^(label|title|subtitle|text|hint|placeholder|accessibilityLabel|accessibilityHint|action)$/.test(node.name.getText())
        && node.initializer && ts.isStringLiteral(node.initializer) && /[à-ÿ’ ]/i.test(node.initializer.text)) forgotten.push(`${where} : ${node.initializer.text}`);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { texts, words, forgotten };
}

/** Français enregistré tel quel et traduit à l'affichage, ou réservé aux messages techniques. */
const KEPT = [
  'Séance libre', 'Séance de retour', 'Vers mon objectif', 'Mon programme', 'Apple Santé', 'étirement', 'Maison sans matériel',
  'Harcèlement ou haine', 'Nudité ou contenu sexuel', 'Contenu choquant', 'Conseil dangereux',
  'Notification impossible', 'Enregistrement local impossible', 'Identifiant Meta absent', 'Story impossible sur le web', 'Supabase non configuré',
];
const TRANSLATING = /^(tr|plural|localized|savedName)$/;

/** Morceaux de français écrits en dehors de `tr`, même au milieu d'une expression. */
function leftovers() {
  const found: string[] = [];
  const names = new Set([...FOODS, ...PROGRAMS].map((x) => x.name));
  for (const file of files(SRC)) {
    const where = relative(SRC, file);
    if (/^data.(foods|programs|avatar|visuals|anatomy|terms)/.test(where)) continue;
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node) => {
      if (ts.isCallExpression(node) && TRANSLATING.test(node.expression.getText())) {
        if (node.expression.getText() !== 'localized') node.arguments.forEach((x) => { if (!ts.isStringLiteralLike(x)) visit(x); });
        return;
      }
      if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) && /[à-ÿÀ-Ö’«»]/.test(node.text)
        && !KEPT.includes(node.text) && !names.has(node.text)) found.push(`${where} : ${node.text}`);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return found;
}

const holes = (s: string) => [...new Set(s.match(/\{\d\}/g))].sort().join();

describe('traductions', () => {
  const { texts, words, forgotten } = scan();
  for (const e of EXERCISES) for (const m of [e.muscle, ...e.secondary]) texts.set(m, 'data/exercises.json');
  for (const w of ['jour', 'semaine', 'mois', 'an']) words.set(w, 'lib/premium.ts');
  for (const x of [...PROGRAMS, ...FOODS]) texts.set(x.name, 'data');
  for (const slot of SLOTS) for (const x of AVATAR[slot]) texts.set(x.name, 'data/avatar.ts');
  for (const p of PROGRAMS) texts.set(p.description, 'data');
  // Enregistrés tels quels puis traduits à l'affichage.
  for (const x of ['Saison, semaine {0}', 'Séance libre', 'Séance de retour', 'Vers mon objectif', 'Mon programme', 'Apple Santé', 'rép.']) texts.set(x, 'enregistré');

  test('chaque texte a sa traduction anglaise', () => {
    expect([...texts].filter(([t]) => !(t in EN)).map(([t, where]) => `${where} : ${t}`)).toEqual([]);
    expect([...words].filter(([w]) => !(w in EN_PLURALS)).map(([w, where]) => `${where} : ${w}`)).toEqual([]);
  });
  test('aucun texte d’écran n’est écrit sans passer par tr', () => {
    expect(forgotten).toEqual([]);
    expect(leftovers()).toEqual([]);
  });
  test('la traduction ne garde que des valeurs qui existent', () => {
    expect(Object.entries(EN).filter(([fr, en]) => holes(en).split(',').some((h) => h && !fr.includes(h))).map(([fr]) => fr)).toEqual([]);
  });
});

describe('en anglais', () => {
  beforeAll(() => setLanguage('en'));
  afterAll(() => setLanguage('fr'));

  test('nombres, dates, heures et accords', () => {
    expect(num(1250.5)).toBe('1,250.5');
    expect(parseNum('1,250')).toBe(1250);
    expect(parseNum('82,5')).toBe(82.5);
    expect(parseNum('82.5')).toBe(82.5);
    expect(dateLabel(new Date(2026, 11, 27))).toBe('Sun 27 Dec');
    expect(timeLabel({ hour: 18, minute: 0 })).toBe('18:00');
    expect([0, 1, 2].map((n) => plural(n, 'séance'))).toEqual(['0 workouts', '1 workout', '2 workouts']);
    expect(agree(1, 'fois', 'fois')).toBe('time');
  });
  test('exercices : nom, explications et recherche dans les deux langues', () => {
    expect(Object.keys(english)).toHaveLength(EXERCISES.length);
    expect(exerciseName('25')).toBe('Barbell bench press');
    expect(getExercise('25')!.steps[0]).toMatch(/^Lie flat/);
    expect(searchExercises({ query: 'bench press' })[0].id).toBe('25');
    expect(searchExercises({ query: 'développé couché' }).some((e) => e.id === '25')).toBe(true);
    expect(new Set(EXERCISES.map((e) => e.en)).size).toBe(EXERCISES.length);
    expect([ZONES.dos, EQUIPMENTS.barre]).toEqual(['Back', 'Barbell']);
  });
  test('les noms enregistrés suivent la langue, ceux de la personne ne changent pas', () => {
    expect(savedName('Saison, semaine 3')).toBe('Season, week 3');
    expect(savedName('Séance libre')).toBe('Open workout');
    expect(savedName('Mon mardi')).toBe('Mon mardi');
    expect(searchFoods('chicken')[0].name).toBe('Blanc de poulet cuit');
  });
  test('une séance se publie en français et se lit dans la langue de chacun', () => {
    const shared = shareable({ ...workout(new Date(2026, 0, 5), [three('25', 62.5)]), title: 'Séance libre' });
    expect(shared).toMatchObject({ title: 'Séance libre', exercises: [{ name: getExercise('25')!.fr, best: '62,5 kg × 10' }] });
    expect(translateShared(shared)).toMatchObject({ title: 'Open workout', exercises: [{ name: 'Barbell bench press', best: '62.5 kg × 10' }] });
  });
});

test('langue choisie : celle du téléphone si elle existe, sinon l’anglais', () => {
  expect(pickLanguage(['fr'])).toBe('fr');
  expect(pickLanguage(['es', 'fr'])).toBe('fr');
  expect(pickLanguage(['es', null])).toBe('en');
  expect(pickLanguage([])).toBe('en');
});

test('une constante traduite suit les changements de langue', () => {
  const x = localized([{ id: 'dos', label: 'Dos' }], ['label']);
  expect(x[0]).toEqual({ id: 'dos', label: 'Dos' });
  setLanguage('en');
  expect(x[0]).toEqual({ id: 'dos', label: 'Back' });
  expect(inFrench(() => tr('Dos'))).toBe('Dos');
  setLanguage('fr');
});
