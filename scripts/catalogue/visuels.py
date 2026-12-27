"""
Prépare les dessins des exercices, aux couleurs d'Amigains, et écrit src/data/visuals.ts.

Source : https://github.com/sergei-argutin/exercise-dataset (RepDB, offre gratuite).
Sa licence autorise l'usage dans une application avec la mention « Exercise data by RepDB (repdb.co) »
et permet de recolorer. Elle interdit de republier la collection comme jeu de données et de s'en servir
pour une IA générative : ce script ne fait que changer des teintes et la taille.

Usage : python3 scripts/catalogue/visuels.py chemin/vers/exercise-dataset   (demande Pillow et numpy)
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
SRC = Path(sys.argv[1])
OUT = ROOT / 'assets/exercises'
SIZE = 384
GREEN = 112  # Teinte émeraude, sur l'échelle 0 à 255 de Pillow

MUSCLES = {
    'pectoraux': 'pectoralis-major', 'biceps': 'biceps-brachii', 'triceps': 'triceps-brachii',
    'épaules': 'lateral-deltoid', 'grand dorsal': 'latissimus-dorsi', 'haut du dos': 'rhomboids',
    'quadriceps': 'quadriceps', 'ischio-jambiers': 'hamstrings', 'fessiers': 'gluteus-maximus',
    'mollets': 'gastrocnemius', 'abdominaux': 'rectus-abdominis', 'avant-bras': 'forearm-flexors',
    'lombaires': 'erector-spinae', 'trapèzes': 'trapezius', 'adducteurs': 'adductors',
    'abducteurs': 'abductors', 'dentelé antérieur': 'serratus-anterior',
}


def recolor(im: Image.Image, low: int, high: int) -> Image.Image:
    """Passe les teintes comprises entre low et high en vert émeraude."""
    h, s, v = (np.asarray(c).copy() for c in im.convert('HSV').split())
    hit = (h >= low) & (h <= high)
    # Le vert paraît plus clair que le bleu : on assombrit un peu les couleurs franches.
    vivid = hit & (s > 110)
    v[vivid] = (v[vivid] * 0.8).astype('uint8')
    h[hit] = GREEN
    s[hit & (s < 45)] = (s[hit & (s < 45)] * 0.7).astype('uint8')
    return Image.merge('HSV', [Image.fromarray(c) for c in (h, s, v)]).convert('RGB')


OUT.mkdir(parents=True, exist_ok=True)
for old in OUT.glob('*.webp'):
    old.unlink()

records = {r['id']: r for r in json.loads((SRC / 'exercises.json').read_text())['exercises']}
visuals, used = {}, []
for line in (HERE / 'visuels.txt').read_text().splitlines():
    if not line or line.startswith('#'):
        continue
    slug, ids = line.split(':')
    flat = records[slug]['images']['flat']
    names = []
    for i, pose in enumerate([p for p in ('start', 'peak', 'main') if p in flat]):
        im = Image.open(SRC / flat[pose]).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS)
        names.append(f'{slug}-{i + 1}')
        recolor(im, 118, 185).save(OUT / f'{names[-1]}.webp', quality=78, method=6)
    used.append((slug, names))
    for x in ids.split():
        assert x not in visuals, f'{x} a deux dessins'
        visuals[x] = slug

for muscle in MUSCLES.values():
    im = Image.open(SRC / f'images/muscles/{muscle}.webp').convert('RGBA')
    out = recolor(im.convert('RGB'), 0, 40).convert('RGBA')
    out.putalpha(im.getchannel('A'))
    out.save(OUT / f'muscle-{muscle}.webp', quality=85, method=6)

req = lambda n: f"require('../../assets/exercises/{n}.webp')"
lines = [
    '// Fichier écrit par scripts/catalogue/visuels.py : ne pas modifier à la main.',
    '/* eslint-disable @typescript-eslint/no-require-imports */', '',
    '/** Dessins par mouvement : position de départ, puis position finale quand elle existe. */',
    'const POSES: Record<string, number[]> = {',
    *[f"  '{s}': [{', '.join(map(req, n))}]," for s, n in used], '};', '',
    '/** Muscle principal, pour les exercices sans dessin. */',
    'const MUSCLES: Record<string, number> = {',
    *[f"  '{fr}': {req('muscle-' + m)}," for fr, m in MUSCLES.items()], '};', '',
    'const POSE_OF: Record<string, string> = {',
    *[f"  '{k}': '{v}'," for k, v in sorted(visuals.items(), key=lambda kv: int(kv[0]))], '};', '',
    'export const posesOf = (id: string): number[] | undefined => POSES[POSE_OF[id]];',
    'export const muscleImage = (muscle: string): number | undefined => MUSCLES[muscle];', '',
]
(ROOT / 'src/data/visuals.ts').write_text('\n'.join(lines))
print(len(visuals), 'exercices,', len(used), 'mouvements,', sum(f.stat().st_size for f in OUT.glob('*')) // 1024, 'Ko')
