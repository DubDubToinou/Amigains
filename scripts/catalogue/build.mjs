/**
 * Construit src/data/exercises.json, et src/data/exercises.en.json pour les explications en anglais.
 *
 * Source : https://github.com/hasaneyldrm/exercises-dataset (textes et données sous licence MIT).
 * Les images et GIF de cette source appartiennent à Gym visual et ne sont PAS repris ici.
 * Les noms français viennent des fichiers noms-fr-*.txt de ce dossier.
 *
 * Usage : node scripts/catalogue/build.mjs [chemin/vers/exercises.json]
 */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SOURCE =
  'https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/data/exercises.json';

const raw = process.argv[2]
  ? JSON.parse(await readFile(process.argv[2], 'utf8'))
  : await (await fetch(SOURCE)).json();

const names = new Map();
for (const file of (await readdir(here)).filter((f) => /^noms-fr-.*\.txt$/.test(f))) {
  for (const line of (await readFile(join(here, file), 'utf8')).split('\n')) {
    if (!line) continue;
    const cut = line.indexOf('|');
    names.set(line.slice(0, cut), line.slice(cut + 1));
  }
}

const ZONES = {
  chest: 'pectoraux', back: 'dos', shoulders: 'epaules', 'upper arms': 'bras',
  'lower arms': 'avant-bras', waist: 'abdos', 'upper legs': 'cuisses',
  'lower legs': 'mollets', cardio: 'cardio', neck: 'cou',
};

const EQUIPMENT = {
  'body weight': 'poids-du-corps', assisted: 'poids-du-corps', dumbbell: 'halteres',
  barbell: 'barre', 'olympic barbell': 'barre', 'trap bar': 'barre', 'ez barbell': 'barre-ez',
  cable: 'poulie', 'leverage machine': 'machine', 'sled machine': 'machine',
  'smith machine': 'smith', band: 'elastique', 'resistance band': 'elastique',
  kettlebell: 'kettlebell', weighted: 'leste', 'stability ball': 'ballon', 'bosu ball': 'ballon',
  'medicine ball': 'medecine-ball', 'stationary bike': 'machine-cardio',
  'elliptical machine': 'machine-cardio', 'stepmill machine': 'machine-cardio',
  'skierg machine': 'machine-cardio', 'upper body ergometer': 'machine-cardio',
  rope: 'accessoire', roller: 'accessoire', 'wheel roller': 'accessoire', hammer: 'accessoire',
  tire: 'accessoire',
};

const MUSCLES = {
  abs: 'abdominaux', abdominals: 'abdominaux', 'lower abs': 'abdominaux', core: 'gainage',
  obliques: 'obliques', pectorals: 'pectoraux', chest: 'pectoraux', 'upper chest': 'haut des pectoraux',
  biceps: 'biceps', brachialis: 'brachial', triceps: 'triceps', forearms: 'avant-bras',
  'wrist flexors': 'avant-bras', 'wrist extensors': 'avant-bras', wrists: 'poignets', hands: 'mains',
  'grip muscles': 'mains', delts: 'épaules', shoulders: 'épaules', deltoids: 'épaules',
  'rear deltoids': 'arrière des épaules', 'rotator cuff': 'coiffe des rotateurs',
  'serratus anterior': 'dentelé antérieur', glutes: 'fessiers', quads: 'quadriceps',
  quadriceps: 'quadriceps', hamstrings: 'ischio-jambiers', calves: 'mollets', soleus: 'soléaire',
  shins: 'tibial antérieur', adductors: 'adducteurs', 'inner thighs': 'adducteurs', groin: 'adducteurs',
  abductors: 'abducteurs', 'hip flexors': 'fléchisseurs de hanche', 'upper back': 'haut du dos',
  back: 'dos', lats: 'grand dorsal', 'latissimus dorsi': 'grand dorsal', 'lower back': 'lombaires',
  spine: 'lombaires', traps: 'trapèzes', trapezius: 'trapèzes', rhomboids: 'rhomboïdes',
  'levator scapulae': 'cou', sternocleidomastoid: 'cou', ankles: 'chevilles',
  'ankle stabilizers': 'chevilles', feet: 'pieds', 'cardiovascular system': 'cardio',
};

const pick = (map, key, what) => {
  if (!(key in map)) throw new Error(`${what} inconnu : ${key}`);
  return map[key];
};

const STRETCH = /étirement|posture|chien tête|sphinx|automassage|rotations? des (chevilles|poignets)/i;
const HOLD =
  /^(gainage|planche|l-sit|v-sit|équilibre sur les mains|front lever|back lever|maltaise|drapeau|marche|course|vélo|corde à sauter|cordes ondulatoires|ergomètre|sprints|contraction isométrique|essuie-glaces isométriques|pieds rapides)/i;

/** Nom anglais lisible : sans « (male) » ni « v. 2 », avec les mots qu'on emploie en salle. */
const englishName = (name) => {
  const text = name
    .replace('45в°', '45°').replace(/_/g, ' ')
    .replace(/\s*\((fe)?male\)|\s+male$|\s*\((side|back) pov\)|\s*v\. \d/g, '')
    .replace(/^lever\b/, 'machine').replace(/\bsmith\b/, 'Smith machine')
    .replace(/\brevers\b/, 'reverse').replace(/\bsitted\b/, 'seated').replace(/\bside bent\b/, 'side bend')
    .replace('left hook. boxing', 'left hook, boxing').replace(' - (', ' (')
    .replace(/\b(ez|sz|jm)\b/g, (x) => x.toUpperCase()).replace(/\b([tvlwy])([- ])(?=bar|sit|raise|press|pull)/g, (_, x, y) => x.toUpperCase() + y)
    .replace(/\b(arnold|bulgarian|cossack|cuban|hindu|pallof|romanian|russian|spider-man|turkish|zottman)\b/g, (x) => x[0].toUpperCase() + x.slice(1))
    .replace(/\s+/g, ' ').trim();
  return text[0].toUpperCase() + text.slice(1);
};
const seen = new Map();
/** Deux exercices ne portent jamais le même nom. */
const unique = (name) => {
  const n = (seen.get(name) ?? 0) + 1;
  seen.set(name, n);
  return n === 1 ? name : `${name}, variation ${n}`;
};

const out = raw.map((e) => {
  const id = e.id.replace(/^0+/, '');
  const name = names.get(id);
  if (!name) throw new Error(`Nom français manquant : ${id} ${e.name}`);
  const steps = e.instruction_steps.fr;
  if (!steps?.length) throw new Error(`Explication manquante : ${id}`);
  const muscle = pick(MUSCLES, e.target, 'Muscle');
  const secondary = [
    ...new Set(e.secondary_muscles.map((m) => pick(MUSCLES, m, 'Muscle'))),
  ].filter((m) => m !== muscle);
  const stretch = STRETCH.test(name);
  const zone = pick(ZONES, e.body_part, 'Zone');
  return {
    id,
    name,
    en: unique(englishName(e.name)),
    zone,
    muscle,
    secondary,
    equipment: pick(EQUIPMENT, e.equipment, 'Matériel'),
    // « temps » : l'exercice se mesure en durée plutôt qu'en répétitions.
    mode: stretch || HOLD.test(name) ? 'time' : 'reps',
    stretch,
    steps,
  };
});

out.sort((a, b) => a.name.localeCompare(b.name, 'fr'));
await writeFile(
  join(here, '../../src/data/exercises.json'),
  '[\n' + out.map((e) => JSON.stringify(e)).join(',\n') + '\n]\n',
);
await writeFile(
  join(here, '../../src/data/exercises.en.json'),
  '{\n' + raw.map((e) => {
    const steps = e.instruction_steps.en;
    if (!steps?.length) throw new Error(`Explication anglaise manquante : ${e.id}`);
    return `${JSON.stringify(e.id.replace(/^0+/, ''))}:${JSON.stringify(steps)}`;
  }).join(',\n') + '\n}\n',
);
console.log(`${out.length} exercices écrits.`);
