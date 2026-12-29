import { memo, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { itemOf, colorOf } from '@/lib/avatar';
import type { Look } from '@/data/avatar';

/**
 * L'avatar est dessiné en vectoriel façon bande dessinée : contour à l'encre, une ombre franche, un reflet, des traits de plume.
 * Le milieu du corps est à x = 0, le menton vers y = 61, les pieds vers y = 364.
 * Bras, jambes et buste sont des « tubes » : une suite de points avec leur demi-largeur à gauche et à droite. Un vêtement est le
 * même tube, un peu plus large et coupé où il faut : il va donc à toutes les carrures sans dessin à part.
 */
type Station = [x: number, y: number, inner: number, outer: number];
type Point = [x: number, y: number];

const INK = '#1B1714';
const GOLD = '#F2C230';
const [BRONZE, LEATHER, METAL] = ['#C08444', '#7A4A28', '#C9D0CC'];
const ink = (w = 1.7) => ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round', strokeLinecap: 'round' }) as const;

const f = (n: number) => n.toFixed(1);
const toLine = (pts: number[][]) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`;
const toPath = (pts: number[][]) => `${toLine(pts)}Z`;

/** Éclaircit (`by` positif) ou fonce une couleur. */
export function tone(hex: string, by: number) {
  const to = by > 0 ? 255 : 0;
  const k = Math.abs(by);
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('')}`;
}
const light = (hex: string) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0);
const isDark = (hex: string) => light(hex) < 210;
/** Détail visible sur n'importe quelle couleur de tissu. */
const line = (hex: string) => tone(hex, isDark(hex) ? 0.28 : -0.22);
/** Bande contrastée : blanche, sauf sur un tissu déjà clair. */
const stripe = (hex: string) => (light(hex) > 500 ? line(hex) : '#F3F5F2');

/** Points intermédiaires d'une courbe qui passe par toutes les stations. */
function smooth(s: Station[]): Station[] {
  const at = (i: number) => s[Math.min(s.length - 1, Math.max(0, i))];
  const out: Station[] = [];
  for (let i = 0; i < s.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      out.push([0, 1, 2, 3].map((j) =>
        0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)) as Station);
    }
  }
  return [...out, s[s.length - 1]];
}

/** Partie du tube entre deux hauteurs. */
function cut(s: Station[], from: number, to: number): Station[] {
  const mid = (y: number): Station | null => {
    const i = s.findIndex((p, n) => n < s.length - 1 && p[1] <= y && s[n + 1][1] >= y);
    if (i < 0) return null;
    const t = (y - s[i][1]) / (s[i + 1][1] - s[i][1] || 1);
    return [0, 1, 2, 3].map((j) => s[i][j] + (s[i + 1][j] - s[i][j]) * t) as Station;
  };
  return [mid(from), ...s.filter((p) => p[1] > from && p[1] < to), mid(to)].filter((p) => p !== null);
}

/** Contour du tube, de `a` à `b` fois sa demi-largeur (-1 à 1 pour le tube entier). `grow` l'élargit. */
function band(s: Station[], a = -1, b = 1, grow = 0) {
  const side = (k: number) => s.map(([x, y, inner, outer], i) => {
    const [p, n] = [s[Math.max(0, i - 1)], s[Math.min(s.length - 1, i + 1)]];
    const len = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1;
    const w = (k < 0 ? inner : outer) + grow;
    return [x + ((n[1] - p[1]) / len) * w * k, y - ((n[0] - p[0]) / len) * w * k];
  });
  return toPath([...side(b), ...side(a).reverse()]);
}

/** Reflet en amande le long d'un tube, centré à `k` fois sa demi-largeur. */
function almond(s: Station[], from: number, to: number, k: number, wide: number) {
  const c = cut(s, from, to);
  const side = (z: number) => c.map(([x, y, i, o], n) => [x + ((i + o) / 2) * (k + z * wide * Math.sin((Math.PI * n) / (c.length - 1))), y]);
  return toPath([...side(-1), ...side(1).reverse()]);
}

/** Trait de plume le long d'une courbe de Bézier : plein au milieu, fin aux bouts. */
function stroke([a, b, c, d]: Point[], width: number) {
  const left: number[][] = [];
  const right: number[][] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const u = 1 - t;
    const at = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    const dir = (k: 0 | 1) => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
    const len = Math.hypot(dir(0), dir(1)) || 1;
    const h = width * 0.5 * (0.18 + 0.82 * Math.sin(Math.PI * Math.min(1, t * 1.15)));
    left.push([at(0) - (dir(1) / len) * h, at(1) + (dir(0) / len) * h]);
    right.push([at(0) + (dir(1) / len) * h, at(1) - (dir(0) / len) * h]);
  }
  return toPath([...left, ...right.reverse()]);
}

const Pen = ({ at, w = 1.5, o = 0.4 }: { at: Point[]; w?: number; o?: number }) => (o > 0.02 ? <Path d={stroke(at, w)} fill="#000000" opacity={o} /> : null);
const Shade = ({ d, o = 0.24 }: { d: string; o?: number }) => <Path d={d} fill="#000000" opacity={o} />;
const Lit = ({ d, o = 0.1 }: { d: string; o?: number }) => <Path d={d} fill="#FFFFFF" opacity={o} />;
const Line = ({ d, color = INK, w = 1.4, o }: { d: string; color?: string; w?: number; o?: number }) => (
  <Path d={d} stroke={color} strokeWidth={w} opacity={o} fill="none" strokeLinecap="round" strokeLinejoin="round" />
);

/** Un membre et son reflet de l'autre côté. */
const Both = ({ children }: { children: ReactNode }) => (
  <>
    <G transform="scale(-1 1)">{children}</G>
    <G>{children}</G>
  </>
);

// ---------------------------------------------------------------- Carrures

/** jx : milieu de l'épaule ; sp : écart du bras vers le bas ; trap : trapèzes ; def : dessin des muscles, de 0 à 1. */
type Build = { jx: number; arm: number; fore: number; ch: number; wa: number; hi: number; th: number; calf: number; nk: number; trap: number; sp: number; def: number };
const BUILDS: Record<string, Build> = {
  mince: { jx: 30.5, arm: 7.2, fore: 6.2, ch: 26, wa: 21.5, hi: 23.5, th: 11.6, calf: 9, nk: 8.4, trap: 0, sp: 6, def: 0.15 },
  naturel: { jx: 33, arm: 8.6, fore: 7.2, ch: 29.5, wa: 24, hi: 25.5, th: 13, calf: 10, nk: 9.2, trap: 0.6, sp: 6.5, def: 0.3 },
  fit: { jx: 35.5, arm: 9.6, fore: 7.9, ch: 31.5, wa: 23.5, hi: 25.5, th: 13.6, calf: 10.6, nk: 9.6, trap: 1.2, sp: 7, def: 0.6 },
  muscle: { jx: 40.5, arm: 12.6, fore: 9.8, ch: 37.5, wa: 26, hi: 27.5, th: 15.4, calf: 12, nk: 11.6, trap: 3, sp: 8, def: 1 },
  massif: { jx: 46.5, arm: 15.6, fore: 11.8, ch: 44.5, wa: 32, hi: 31.5, th: 17.8, calf: 13.6, nk: 13.6, trap: 4.5, sp: 9, def: 1 },
  rond: { jx: 38.5, arm: 11.6, fore: 9, ch: 38, wa: 41, hi: 37, th: 18, calf: 12.4, nk: 11.4, trap: 1.5, sp: 11, def: 0 },
};

function measure(look: Look) {
  const base = BUILDS[look.build] ?? BUILDS.naturel;
  const fem = look.shape === 'hanches';
  const round = look.build === 'rond';
  const b = fem
    ? { ...base, jx: base.jx * 0.81, arm: Math.max(6.2, base.arm * 0.78), fore: Math.max(5.4, base.fore * 0.78), ch: base.ch * 0.79, wa: base.wa * 0.82, hi: base.hi * 1.03, th: base.th * 1.03, calf: base.calf * 0.95, nk: base.nk * 0.71, trap: base.trap * 0.3, def: base.def * 0.93 }
    : base;
  const { jx, arm: a, fore: o, ch, wa, hi, th: t, calf: q, nk, sp, trap, def } = b;
  /** Milieu du bras à une hauteur donnée. */
  const ax = (y: number) => (y < 133 ? jx + (sp * (y - 88)) / 45 : jx + sp + (sp * 0.75 * (y - 133)) / 43);
  const arm = (y: number, inner: number, outer: number, u: number): Station => [ax(y), y, inner * u, outer * u];
  const leg = (y: number, inner: number, outer: number, u: number, dx = 0): Station => [t + 0.6 + dx, y, inner * u, outer * u];
  const trunk = (y: number, w: number): Station => [0, y, w, w];
  const fore = [arm(150, 1.02, 1.18, o), arm(162, 0.8, 0.84, o), arm(172, 0.56, 0.6, o), arm(179, 0.52, 0.54, o)];
  return {
    ...b, fem, round, ax,
    hx: t + 0.6,
    torso: smooth([
      trunk(60, nk * 0.98), trunk(66, nk + 1.5 + trap * 0.5), trunk(71, nk + 6 + trap * 1.6), trunk(76, jx - a * 0.35), trunk(84, jx - a * 0.2), trunk(97, ch - 1), trunk(106, ch),
      trunk(120, round ? (ch + wa) / 2 : (ch * 1.1 + wa) / 2.1), trunk(140, wa), trunk(150, wa + (round ? 0.4 : 1.2)), trunk(162, round ? hi * 1.04 : hi * 0.97), trunk(174, hi), trunk(188, hi), trunk(202, Math.max(hi, 2.15 * t + 3)),
    ]),
    limb: smooth([arm(80, 0.55, 0.6, a), arm(86, 0.9, 0.95, a), arm(97, 0.94, 1, a), arm(107, 0.98, 0.8, a), arm(114, 1.04 + 0.06 * def, 0.88, a), arm(121, 1 + 0.06 * def, 0.98 + 0.05 * def, a), arm(128, 0.78, 0.86, a), arm(134, 0.68, 0.76, a), arm(142, 0.98, 1.22, o), ...fore]),
    /** Manche ample : elle tombe droit depuis l'épaule. */
    sleeve: smooth([arm(80, 0.55, 0.6, a), arm(97, 0.94, 1.04, a), arm(107, 1, 1.06, a), arm(115, 1.02, 1.02, a), arm(124, 0.98, 0.99, a), arm(134, 0.86, 0.96, a), arm(144, 1, 1.2, o), arm(158, 0.94, 1.06, o), arm(170, 0.78, 0.84, o), arm(179, 0.62, 0.66, o)]),
    shin: smooth([
      leg(176, 1, 1, t), leg(196, 0.99, 1.1, t, 0.4), leg(214, 0.94, 1.08, t, 0.8), leg(232, 0.84, 0.92, t, 1.2), leg(246, 0.8, 0.72, t, 1.6), leg(257, 0.66, 0.58, t, 1.8), leg(267, 0.56, 0.55, t, 2),
      leg(277, 0.56, 0.58, t, 2), leg(289, 1, 1.04, q, 2), leg(300, 1.06, 1.02, q, 2), leg(314, 0.8, 0.76, q, 2), leg(331, 0.48, 0.48, q, 2), leg(350, 0.46, 0.46, q, 2),
    ]),
    /** Jambe de pantalon ample. */
    pant: smooth([leg(176, 1, 1, t), leg(196, 0.99, 1.1, t, 0.4), leg(218, 0.93, 1.05, t, 0.9), leg(240, 0.82, 0.92, t, 1.4), leg(262, 0.72, 0.8, t, 1.9), leg(290, 0.98, 1.06, q, 2), leg(316, 0.84, 0.88, q, 2), leg(334, 0.7, 0.74, q, 2), leg(346, 0.6, 0.64, q, 2)]),
  };
}
type Body = ReturnType<typeof measure>;

/** Tube plein : contour à l'encre et ombre franche sur un bord. */
const Tube = ({ s, color, grow = 0, from = 0.38 }: { s: Station[]; color: string; grow?: number; from?: number }) => (
  <>
    <Path d={band(s, -1, 1, grow)} fill={color} {...ink()} />
    <Shade d={band(s, from, 1, grow - 0.8)} />
  </>
);

// ---------------------------------------------------------------- Bas du corps

function Legs({ look, b }: { look: Look; b: Body }) {
  const skin = colorOf(look, 'skin');
  const { hx, th: t, calf: q, def } = b;
  const x = hx + 1.6;
  const covered = !['short', 'boxe', 'gladiateur'].includes(look.bottom);
  if (covered) return <Both><Tube s={cut(b.shin, 320, 350)} color={skin} /></Both>;
  return (
    <Both>
      <Tube s={b.shin} color={skin} from={0.42} />
      <Pen at={[[x - t * 0.05, 238], [x - t * 0.75, 240], [x - t * 0.8, 256], [x - t * 0.28, 258]]} w={1.7} o={0.2 + 0.3 * def} />
      <Pen at={[[x + t * 0.42, 236], [x + t * 0.5, 246], [x + t * 0.42, 254], [x + t * 0.26, 259]]} o={0.18 + 0.3 * def} />
      <Pen at={[[x - t * 0.3, 262], [x - t * 0.26, 272], [x + t * 0.26, 272], [x + t * 0.32, 262]]} o={0.42} />
      <Pen at={[[x - t * 0.24, 260], [x - t * 0.1, 257], [x + t * 0.12, 257], [x + t * 0.26, 260]]} w={1} o={0.36} />
      <Pen at={[[x + q * 0.12, 280], [x + q * 0.42, 294], [x + q * 0.3, 308], [x + q * 0.02, 326]]} o={0.18 + 0.3 * def} />
      <Pen at={[[x - q * 0.82, 288], [x - q * 0.5, 300], [x - q * 0.55, 306], [x - q * 0.68, 313]]} w={1.4} o={0.15 + 0.33 * def} />
      <Lit d={almond(b.shin, 276, 312, -0.5, 0.2)} />
    </Both>
  );
}

function Bottom({ look, b }: { look: Look; b: Body }) {
  const color = colorOf(look, 'bottomColor');
  const kind = look.bottom;
  const { hx, th: t, calf: q } = b;
  const x = hx + 1.6;
  const short = kind === 'short' || kind === 'boxe';
  const tight = kind === 'legging' || kind === 'heros';
  const [to, grow] = { short: [238, 3.2], boxe: [248, 5], legging: [337, 0.4], heros: [337, 0.4], spatial: [344, 3.6] }[kind] ?? [344, 2.4];
  if (kind === 'gladiateur') return <Skirt b={b} color={color} />;
  const cloth = cut(short || tight ? b.shin : b.pant, 177, to);
  const hips = cut(b.torso, 173, 186);
  const detail = line(color);
  const trim = stripe(color);
  return (
    <>
      {short ? <Both><Shade d={band(cut(b.shin, to, to + 7))} o={0.18} /></Both> : null}
      <Both>
        <Path d={band(cloth, -1, 1, grow)} fill={color} {...ink()} />
        {kind === 'boxe' || kind === 'bandes' ? <Path d={band(cloth, 0.55, 0.9, grow - 0.4)} fill={trim} /> : null}
        {kind === 'boxe' ? <Path d={band(cut(cloth, to - 6, to - 0.8), -1, 1, grow - 0.8)} fill={trim} /> : null}
        {kind === 'camouflage' ? [[-0.35, 200], [0.4, 214], [-0.3, 234], [0.35, 254], [-0.35, 276], [0.3, 296], [-0.2, 318]].map(([k, y], i) => {
          const at = cut(cloth, y, y + 1)[0];
          const [cx, w] = [at[0] + k * at[2], at[2] * 0.55];
          return <Path key={y} d={`M${f(cx - w)} ${y}C${f(cx - w)} ${y - 9} ${f(cx - w * 0.2)} ${y - 4} ${f(cx + w * 0.2)} ${y - 7}C${f(cx + w)} ${y - 10} ${f(cx + w * 1.1)} ${y - 1} ${f(cx + w * 0.7)} ${y + 3}C${f(cx + w * 0.3)} ${y + 7} ${f(cx)} ${y + 2} ${f(cx - w * 0.4)} ${y + 6}C${f(cx - w * 0.8)} ${y + 8} ${f(cx - w)} ${y + 5} ${f(cx - w)} ${y}Z`} fill={i % 2 ? detail : tone(color, -0.35)} />;
        }) : null}
        <Shade d={band(cloth, 0.42, 1, grow - 0.8)} />
        <Lit d={almond(cloth, 192, short ? to - 9 : 242, -0.4, 0.2)} o={0.09} />
      </Both>
      <Path d={band(hips, -0.6, 0.6)} fill={color} />
      <Both>
        <Pen at={[[2, 184], [6, 188], [11, 190], [16, 189]]} o={0.5} />
        {short ? (
          <>
            <Pen at={[[x + t * 0.5, 200], [x + t * 0.3, 212], [x + t * 0.35, 222], [x + t * 0.1, 234]]} o={0.5} />
            {kind === 'short' ? <Path d={band(cut(cloth, to - 5.4, to - 4.6), -1, 1, grow - 0.6)} fill={detail} /> : null}
          </>
        ) : (
          <>
            <Pen at={[[x - t * 0.1, 240], [x - t * 0.75, 242], [x - t * 0.8, 256], [x - t * 0.3, 258]]} o={0.5} />
            <Pen at={[[x - t * 0.3, 264], [x, 271], [x + t * 0.2, 271], [x + t * 0.3, 264]]} w={1.3} o={0.5} />
            <Pen at={[[x + q * 0.1, 284], [x + q * 0.42, 296], [x + q * 0.3, 308], [x, 322]]} w={1.4} o={0.5} />
          </>
        )}
        {kind === 'jogging' || kind === 'bandes' ? <Path d={band(cut(cloth, to - 7, to), -1, 1, grow + 0.3)} fill={detail} {...ink(1.4)} /> : null}
        {kind === 'spatial' ? [[204, 208], [246, 268]].map(([y, z]) => <Path key={y} d={band(cut(cloth, y, z), -1, 1, grow + 0.4)} fill={detail} {...ink(1.4)} />) : null}
        {!short && !tight ? <Pen at={[[x - q * 0.8, 326], [x - q * 0.2, 331], [x + q * 0.2, 330], [x + q * 0.7, 325]]} w={1.4} o={0.4} /> : null}
      </Both>
      {kind === 'heros' ? <Path d={`M${f(-b.hi - 1)} 176H${f(b.hi + 1)}L${f(b.hi - 0.5)} 189C${f(b.hi * 0.6)} 191 ${f(b.hi * 0.34)} 198 5 207H-5C${f(-b.hi * 0.34)} 198 ${f(-b.hi * 0.6)} 191 ${f(-b.hi + 0.5)} 189Z`} fill={colorOf(look, 'shoesColor')} {...ink(1.5)} /> : null}
      <Pen at={[[0, 180], [0.6, 184], [0.4, 190], [0, 195]]} w={1.4} o={0.5} />
    </>
  );
}

/** Jupe de lanières cloutées sur une tunique. */
function Skirt({ b, color }: { b: Body; color: string }) {
  const [top, low, n] = [b.hi + 1, b.hx + b.th + 5, 7];
  return (
    <>
      <Both><Shade d={band(cut(b.shin, 236, 246))} o={0.2} /></Both>
      <Path d={`M${f(-top)} 172H${f(top)}L${f(low)} 236Q0 247 ${f(-low)} 236Z`} fill={color} {...ink()} />
      {Array.from({ length: n }, (_, i) => {
        const at = (k: number, w: number) => -w + (2 * w * k) / n;
        const end = 223 + 6 * (1 - ((i - 3) / 3) ** 2);
        const mid = (at(i, low) + at(i + 1, low)) / 2;
        const stud = (t: number) => ((at(i, top) + at(i + 1, top)) / 2) * (1 - t) + mid * t;
        return (
          <G key={i}>
            <Path d={`M${f(at(i, top))} 173H${f(at(i + 1, top))}L${f(at(i + 1, low + 1) - 0.6)} ${f(end)}L${f(mid)} ${f(end + 6)}L${f(at(i, low + 1) + 0.6)} ${f(end)}Z`} fill={i % 2 ? LEATHER : tone(LEATHER, 0.1)} {...ink(1.4)} />
            {[0.35, 0.72].map((t) => <Circle key={t} cx={stud(t)} cy={173 + (end - 173) * t} r={2} fill={GOLD} {...ink(0.9)} />)}
          </G>
        );
      })}
      <Shade d={`M${f(top)} 173L${f(low + 1)} 224L${f(low)} 236L${f(low * 0.62)} 240L${f(top * 0.55)} 173Z`} o={0.2} />
    </>
  );
}

/** Bottes et jambières : elles montent sur le mollet, donc par-dessus le pantalon. */
const TALL = ['heros', 'gladiateur', 'spatial'];
function TallShoes({ look, b }: { look: Look; b: Body }) {
  const kind = look.shoes;
  const bare = kind === 'gladiateur';
  const moon = kind === 'spatial';
  const color = bare ? colorOf(look, 'skin') : colorOf(look, 'shoesColor');
  const naked = ['short', 'boxe', 'gladiateur'].includes(look.bottom);
  const s = naked && !moon ? b.shin : b.pant;
  const grow = bare ? (naked ? 1.4 : 3.2) : moon ? 4.4 : naked ? 2.4 : 3.2;
  const x = b.hx + 2;
  const w = b.calf * 0.46 + (moon ? 6 : 2.6);
  const e = w + (moon ? 8 : 9);
  const sole = moon ? '#3A4642' : bare ? LEATHER : tone(color, -0.35);
  const shaft = cut(s, moon ? 312 : bare ? 280 : 286, moon ? 352 : bare ? 334 : 350);
  const shell = bare ? BRONZE : color;
  return (
    <Both>
      {bare ? <Path d={band(cut(b.shin, 330, 352))} fill={color} {...ink(1.5)} /> : null}
      <Path d={`M${f(x - w - 0.8)} 344H${f(x + w + 0.8)}C${f(x + w + 3)} 351 ${f(x + e)} 352 ${f(x + e)} 361H${f(x - w - 2.4)}C${f(x - w - 3)} 355 ${f(x - w - 1.4)} 350 ${f(x - w - 0.8)} 344Z`} fill={color} {...ink(1.6)} />
      <Shade d={`M${f(x + w + 2)} 352C${f(x + w + 7)} 353.5 ${f(x + e - 0.6)} 356 ${f(x + e - 0.6)} 360.5H${f(x - 1)}C${f(x + 3)} 357 ${f(x + w)} 356 ${f(x + w + 2)} 352Z`} />
      {bare ? <Line d={`M${f(x - w - 1)} 351L${f(x + w + 6)} 356M${f(x + w + 1)} 347.5L${f(x - w - 1.6)} 357M${f(x + 2)} 351L${f(x + 5)} 360`} color={LEATHER} w={2.6} /> : null}
      <Path d={`M${f(x - w - 2.8)} ${moon ? 356.5 : 360}H${f(x + e + 0.4)}V363.8H${f(x - w - 2.8)}Z`} fill={sole} {...ink(1.4)} />
      {moon ? <Line d={`M${f(x - w)} 360.4H${f(x + e - 2)}`} color={METAL} w={1.4} /> : null}
      <Path d={band(shaft, -1, 1, grow)} fill={shell} {...ink()} />
      <Shade d={band(shaft, 0.38, 1, grow - 0.8)} />
      <Lit d={almond(shaft, shaft[0][1] + 6, shaft[shaft.length - 1][1] - 6, -0.45, 0.24)} o={0.24} />
      {bare ? (
        <>
          <Path d={band(cut(s, 278, 284), -1, 1, grow + 0.8)} fill={GOLD} {...ink(1.4)} /><Path d={band(cut(s, 329, 334), -1, 1, grow + 0.8)} fill={GOLD} {...ink(1.4)} />
          <Line d={`M${f(x + 0.6)} 287V326`} w={1.3} o={0.5} />
        </>
      ) : moon ? [312, 332].map((y) => <Path key={y} d={band(cut(s, y, y + 6), -1, 1, grow + 0.9)} fill={METAL} {...ink(1.4)} />)
        : <Path d={band(cut(s, 283, 290), -1, 1, grow + 1)} fill={GOLD} {...ink(1.4)} />}
    </Both>
  );
}

function Shoes({ look, b }: { look: Look; b: Body }) {
  const color = look.shoes === 'dorees' ? GOLD : colorOf(look, 'shoesColor');
  const x = b.hx + 2;
  const w = b.calf * 0.46 + 2.6;
  const high = look.shoes === 'montantes';
  const lace = light(color) > 560 ? '#8F9B95' : '#FFFFFF';
  const up = high ? `M${f(x - w - 1)} 333C${f(x)} 335 ${f(x)} 335 ${f(x + w + 1)} 333L${f(x + w + 0.8)} 346` : `M${f(x - w - 0.8)} 347C${f(x - 1)} 351 ${f(x + w - 1)} 350 ${f(x + w + 0.8)} 346`;
  return (
    <Both>
      {high ? null : (
        <>
          <Path d={`M${f(x - w)} 339C${f(x)} 337 ${f(x)} 337 ${f(x + w)} 339V352H${f(x - w)}Z`} fill="#EDEFEA" {...ink(1.3)} />
          <Line d={`M${f(x - w + 1)} 342.5H${f(x + w - 1)}`} color="#B9BDB6" w={1} />
        </>
      )}
      <Path d={`${up}C${f(x + w + 3)} 352 ${f(x + w + 9)} 353.5 ${f(x + w + 9)} 361H${f(x - w - 2.4)}C${f(x - w - 3)} 355 ${f(x - w - 1.4)} 351 ${f(x - w - (high ? 1 : 0.8))} ${high ? 333 : 347}Z`} fill={color} {...ink(1.6)} />
      <Shade d={`M${f(x + w + 3)} 354C${f(x + w + 7)} 354.5 ${f(x + w + 8.6)} 357 ${f(x + w + 8.6)} 360.5H${f(x - 1)}C${f(x + 3)} 357 ${f(x + w)} 357 ${f(x + w + 3)} 354Z`} />
      {look.shoes === 'dorees' ? <Lit d={`M${f(x - w)} 352L${f(x - w + 3)} 351L${f(x - w + 1)} 359H${f(x - w - 1)}Z`} o={0.6} /> : null}
      {look.shoes === 'haltero' ? (
        <Line d={`M${f(x - w * 0.2)} 353.6L${f(x + w + 3.6)} 352.4`} color={lace} w={3.4} />
      ) : (
        <Line d={`M${f(x + 1)} 352.5L${f(x + w + 1.5)} 351M${f(x + 2.5)} 355L${f(x + w + 3.5)} 353.4${high ? `M${f(x)} 347L${f(x + w)} 346M${f(x - 0.5)} 342L${f(x + w)} 341.4` : ''}`} color={lace} w={1.3} />
      )}
      <Path d={`M${f(x - w - 2.8)} 360H${f(x + w + 9.4)}V363.6H${f(x - w - 2.8)}Z`} fill={look.shoes === 'dorees' ? '#FFF3C4' : '#F6F6F1'} {...ink(1.3)} />
      {look.shoes === 'haltero' ? <Path d={`M${f(x - w - 2.8)} 357.5H${f(x + 1)}L${f(x + 3)} 363.6H${f(x - w - 2.8)}Z`} fill="#A8703E" {...ink(1.3)} /> : null}
    </Both>
  );
}

// ---------------------------------------------------------------- Bras

/** Épaule ronde posée sur le bras, en peau ou en tissu. `grow` et `loose` pour une manche. */
function Shoulder({ b, color, grow = 0, loose = false }: { b: Body; color: string; grow?: number; loose?: boolean }) {
  const { jx: J, arm: a, def } = b;
  const g = grow;
  const ox = J + a * 1.42 + g;
  const ex = b.ax(115) + a * (loose ? 1.01 : 0.87) + g;
  const hang = loose ? 0.06 : 0.2;
  const outer = `M${f(J - a * 0.95)} ${f(77.6 - g * 0.5)}C${f(J - a * 0.3)} ${f(73.6 - g * 0.6)} ${f(J + a * 1.1)} ${f(74.6 - g * 0.6)} ${f(ox - 0.4)} 88C${f(ox + a * (loose ? 0.05 : 0.16))} 96 ${f(ex + a * hang)} 107 ${f(ex)} 115.4`;
  const end = `C${f(J + a * 0.75)} 116 ${f(J + a * 0.1)} 112.5 ${f(J - a * 0.45)} 105`;
  return (
    <>
      <Path d={`${outer}${end}C${f(J - a * 0.95)} 98 ${f(J - a * 1.15)} 88 ${f(J - a * 0.95)} ${f(77.6 - g * 0.5)}Z`} fill={color} />
      <Shade d={`M${f(J + a * 0.78)} 78.4C${f(J + a * 1.1)} 80.4 ${f(J + a * 1.3 + g)} 84 ${f(ox - 0.4)} 88C${f(ox + a * (loose ? 0.05 : 0.16))} 96 ${f(ex + a * hang)} 107 ${f(ex)} 115.4${loose ? `L${f(ex - a * 0.62)} 115.4C${f(J + a * 0.9)} 107 ${f(J + a * 1.02)} 104 ${f(J + a)} 98` : `${end}C${f(J + a * 0.2)} 109 ${f(J + a * 0.85)} 107 ${f(J + a)} 98`}C${f(J + a * 1.08)} 91 ${f(J + a * 1.02)} 84 ${f(J + a * 0.78)} 78.4Z`} />
      <Path d={outer} fill="none" {...ink()} />
      <Path d={stroke([[J - a * 0.98, 77.6], [J - a * 1.18, 88], [J - a * 0.95, 98], [J - a * 0.45, 105]], 2)} fill={INK} />
      {loose ? null : <Pen at={[[J - a * 0.6, 102.5], [J - a * 0.1, 110], [J + a * 0.5, 114], [ex - 1, 115.2]]} w={2.1} o={0.5} />}
      <Lit d={`M${f(J - a * 0.3)} 80.4C${f(J + a * 0.1)} 78.6 ${f(J + a * 0.6)} 81 ${f(J + a * 0.62)} 88C${f(J + a * 0.62)} 93 ${f(J + a * 0.3)} 95 ${f(J + a * 0.12)} 91C${f(J)} 87.5 ${f(J - a * 0.5)} 84 ${f(J - a * 0.3)} 80.4Z`} o={0.12} />
      {loose ? null : (
        <>
          <Pen at={[[J + a * 0.1, 95], [J + a * 0.3, 101], [J + a * 0.55, 107], [J + a * 0.88, 114]]} o={0.09 + 0.39 * def} />
          <Pen at={[[J - a * 0.62, 84], [J - a * 0.62, 91], [J - a * 0.42, 98], [J - a * 0.05, 103]]} w={1.4} o={0.39 * def} />
        </>
      )}
    </>
  );
}

/** Reliefs du bras, sur la peau ou à travers un tissu près du corps. */
function ArmMuscles({ b }: { b: Body }) {
  const { arm: a, fore: o, ax: X, def } = b;
  return (
    <>
      <Shade d={`M${f(X(113) - a * 0.82)} 111C${f(X(120) - a)} 121 ${f(X(127) - a * 0.5)} 128 ${f(X(128) + a * 0.1)} 127C${f(X(122) - a * 0.35)} 125 ${f(X(118) - a * 0.62)} 119 ${f(X(113) - a * 0.82)} 111Z`} o={0.1 + 0.12 * def} />
      <Lit d={almond(b.limb, 104, 127, -0.32, 0.3)} />
      <Pen at={[[X(116) + a * 0.72, 115], [X(120) + a * 0.5, 121], [X(126) + a * 0.34, 127], [X(131) + a * 0.42, 132]]} w={1.7} o={0.18 + 0.33 * def} />
      <Pen at={[[X(128) - a * 0.62, 126], [X(131) - a * 0.35, 131], [X(133) - a * 0.05, 132], [X(134) + a * 0.2, 130.5]]} w={1.6} o={0.45} />
      <Pen at={[[X(134) + a * 0.3, 133], [X(144) + o * 0.45, 143], [X(152) + o * 0.4, 152], [X(164) + o * 0.12, 167]]} w={1.6} o={0.18 + 0.3 * def} />
      <Pen at={[[X(138) - o * 0.35, 137], [X(146) - o * 0.25, 146], [X(152) - o * 0.35, 152], [X(160) - o * 0.4, 160]]} w={1.2} o={0.06 + 0.3 * def} />
      <Lit d={almond(b.limb, 137, 164, -0.5, 0.2)} />
    </>
  );
}

function Hand({ b, color, glove }: { b: Body; color: string; glove: boolean }) {
  const x = b.ax(176) + 0.4;
  const h = b.fore * 0.72 + 1;
  const main = `M${f(x - h * 0.72)} 176C${f(x - h * 1.05)} 181 ${f(x - h * 1.2)} 187 ${f(x - h * 0.95)} 193C${f(x - h * 0.8)} 199 ${f(x - h * 0.2)} 202.5 ${f(x + h * 0.35)} 201.5C${f(x + h * 0.95)} 200 ${f(x + h * 1.2)} 192 ${f(x + h * 1.1)} 186C${f(x + h * 1.05)} 181 ${f(x + h * 0.8)} 178 ${f(x + h * 0.7)} 176Z`;
  return (
    <>
      <Path d={main} fill={color} {...ink(1.5)} />
      {glove ? <Path d={`M${f(x - h * 0.72)} 176C${f(x - h * 1.05)} 181 ${f(x - h * 1.2)} 187 ${f(x - h)} 192L${f(x + h * 1.12)} 191C${f(x + h * 1.2)} 184 ${f(x + h * 0.8)} 178 ${f(x + h * 0.7)} 176Z`} fill="#2F3A36" {...ink(1.4)} /> : null}
      <Shade d={`M${f(x + h * 0.55)} 180C${f(x + h * 0.75)} 187 ${f(x + h * 0.5)} 196 ${f(x + h * 0.2)} 200.6C${f(x + h * 0.95)} 199 ${f(x + h * 1.1)} 190 ${f(x + h * 0.98)} 185Z`} />
      <Pen at={[[x - h * 0.3, 201], [x - h * 0.2, 197], [x - h * 0.15, 194], [x - h * 0.2, 191]]} w={1.1} o={0.9} />
      <Pen at={[[x + h * 0.25, 201], [x + h * 0.35, 197], [x + h * 0.35, 194], [x + h * 0.25, 191]]} w={1.1} o={0.9} />
      <Path d={`M${f(x - h * 0.8)} 180C${f(x - h * 1.55)} 184 ${f(x - h * 1.65)} 191 ${f(x - h * 1.1)} 195C${f(x - h * 0.6)} 194 ${f(x - h * 0.5)} 187 ${f(x - h * 0.45)} 183Z`} fill={color} {...ink(1.4)} />
      {glove ? <Path d={band(cut(b.limb, 169, 178), -1, 1, 1.2)} fill={GOLD} {...ink(1.4)} /> : null}
    </>
  );
}

const SLEEVES: Record<string, [to: number, grow: number]> = {
  tshirt: [129, 1.6], raye: [129, 1.6], manches: [176, 0.9], compression: [176, 0.3], capuche: [177, 2.8], veste: [177, 2.4], kimono: [160, 4],
  heros: [176, 0.3], spatial: [177, 3.4],
};

function Arms({ look, b }: { look: Look; b: Body }) {
  const skin = colorOf(look, 'skin');
  const color = colorOf(look, 'topColor');
  const detail = line(color);
  const kind = look.top;
  const [to, grow] = SLEEVES[kind] ?? [0, 0];
  const loose = kind !== 'compression' && kind !== 'heros';
  const s = loose ? b.sleeve : b.limb;
  const sleeve = to ? cut(s, 80, to) : [];
  const { ax: X, arm: a, fore: o } = b;
  return (
    <Both>
      <Hand b={b} color={kind === 'heros' ? colorOf(look, 'shoesColor') : kind === 'spatial' ? METAL : skin} glove={look.extra === 'gants'} />
      {to < 170 ? <><Tube s={b.limb} color={skin} /><ArmMuscles b={b} /></> : null}
      {look.extra === 'gants' && to < 170 ? <Path d={band(cut(b.limb, 169, 178), -1, 1, 1.2)} fill={GOLD} {...ink(1.4)} /> : null}
      {to ? (
        <>
          {to < 170 ? <Shade d={band(cut(b.limb, to, to + 5))} o={0.2} /> : null}
          <Path d={band(sleeve, -1, 1, grow)} fill={color} {...ink()} />
          {kind === 'raye' ? [118.5].map((y) => <Path key={y} d={band(cut(s, y, y + 4.5), -1, 1, grow - 0.7)} fill={detail} />) : null}
          <Shade d={band(sleeve, 0.38, 1, grow - 0.8)} />
          {kind === 'veste' ? <Path d={band(cut(s, 112, to), 0.05, 0.4, grow)} fill={detail} /> : null}
          {loose ? null : <ArmMuscles b={b} />}
          {loose && to > 150 ? (
            <>
              <Pen at={[[X(128) - a * 0.7, 127], [X(131) - a * 0.2, 133], [X(133) + a * 0.2, 133], [X(134) + a * 0.5, 130]]} w={1.7} o={0.45} />
              <Pen at={[[X(134) - a * 0.6, 134], [X(137) - a * 0.2, 138], [X(138), 139], [X(139) + a * 0.4, 137]]} w={1.4} o={0.4} />
              <Pen at={[[X(160) + o * 0.6, 154], [X(160) + o * 0.2, 159], [X(160) - o * 0.2, 160], [X(160) - o * 0.6, 158]]} w={1.4} o={kind === 'kimono' ? 0 : 0.4} />
            </>
          ) : null}
          <Shoulder b={b} color={color} grow={grow} loose={loose} />
          {kind === 'raye' ? [92, 105].map((y) => {
            const e = b.jx + a * 1.42 + grow - (y > 100 ? a * 0.1 : 0);
            return <Path key={y} d={`M${f(b.jx - a * (y > 100 ? 0.35 : 0.95))} ${y}Q${f(b.jx + a * 0.5)} ${y + 3} ${f(e - 0.4)} ${y - 1}V${y + 3.5}Q${f(b.jx + a * 0.5)} ${y + 7.5} ${f(b.jx - a * (y > 100 ? 0.1 : 0.85))} ${y + 4.5}Z`} fill={detail} />;
          }) : null}
          {kind === 'veste' ? <Line d={`M${f(b.jx - a * 0.1)} 77C${f(b.jx + a * 0.9)} 82 ${f(b.jx + a)} 98 ${f(X(114) + a * 0.3)} 114`} color={detail} w={a * 0.34} /> : null}
          {kind === 'raye' || kind === 'tshirt' || kind === 'kimono'
            ? <Path d={band(cut(s, to - 3.6, to - 2.8), -1, 1, grow - 0.7)} fill={detail} />
            : kind === 'heros' ? (
              <>
                <Path d={band(cut(s, 156, to), -1, 1, 1.2)} fill={colorOf(look, 'shoesColor')} {...ink(1.4)} /><Shade d={band(cut(s, 156, to), 0.38, 1, 0.4)} />
                <Path d={band(cut(s, 153, 159), -1, 1, 2)} fill={GOLD} {...ink(1.4)} />
              </>
            ) : <Path d={band(cut(s, to - 6, to), -1, 1, grow + 0.2)} fill={kind === 'spatial' ? METAL : detail} {...ink(1.4)} />}
          {kind === 'spatial' ? [118, 140].map((y) => <Path key={y} d={band(cut(s, y, y + 4), -1, 1, grow + 0.3)} fill={detail} {...ink(1.2)} />) : null}
        </>
      ) : <Shoulder b={b} color={skin} />}
      {kind === 'cuirasse' ? <Pauldron b={b} /> : null}
    </Both>
  );
}

/** Épaulière de bronze et ses lanières. */
function Pauldron({ b }: { b: Body }) {
  const { jx: J, arm: a } = b;
  const o = J + a * 1.42 + 2;
  return (
    <>
      {[-0.5, 0.05, 0.6].map((k) => {
        const x = J + a * k;
        return <Path key={k} d={`M${f(x)} 92H${f(x + a * 0.56)}L${f(x + a * 0.62)} 111L${f(x + a * 0.32)} 115L${f(x + a * 0.04)} 111Z`} fill={LEATHER} {...ink(1.3)} />;
      })}
      <Path d={`M${f(J - a * 1.05)} 77C${f(J - a * 0.3)} 71 ${f(J + a * 1.1)} 71 ${f(o)} 86C${f(o + 1.4)} 92 ${f(o + 0.6)} 97 ${f(o - 0.4)} 101C${f(J + a * 0.8)} 104 ${f(J)} 102 ${f(J - a * 0.95)} 96C${f(J - a * 1.2)} 90 ${f(J - a * 1.2)} 82 ${f(J - a * 1.05)} 77Z`} fill={BRONZE} {...ink()} />
      <Shade d={`M${f(J + a * 0.7)} 76C${f(J + a * 1.2)} 78 ${f(o - 0.6)} 84 ${f(o - 0.4)} 90C${f(o)} 94 ${f(o - 0.6)} 98 ${f(o - 1.2)} 100.4C${f(J + a * 1.05)} 101.6 ${f(J + a * 0.9)} 101.6 ${f(J + a * 0.7)} 101.6C${f(J + a * 1.05)} 94 ${f(J + a * 1.05)} 84 ${f(J + a * 0.7)} 76Z`} />
      <Lit d={`M${f(J - a * 0.5)} 79C${f(J)} 76.4 ${f(J + a * 0.4)} 78 ${f(J + a * 0.4)} 84C${f(J)} 86 ${f(J - a * 0.4)} 85 ${f(J - a * 0.5)} 79Z`} o={0.35} />
      <Path d={`M${f(J - a * 1.08)} 91C${f(J)} 97.5 ${f(J + a * 0.8)} 99.5 ${f(o + 0.6)} 95.6L${f(o - 0.4)} 101C${f(J + a * 0.8)} 104 ${f(J)} 102 ${f(J - a * 0.95)} 96Z`} fill={GOLD} {...ink(1.2)} />
    </>
  );
}

// ---------------------------------------------------------------- Haut du corps

/** Torse nu, visible sous un débardeur. */
function Chest({ b, skin }: { b: Body; skin: string }) {
  const { nk, jx, arm: a, ch, def } = b;
  return (
    <>
      <Path d={band(cut(b.torso, 60, 176))} fill={skin} {...ink()} />
      <Both>
        <Shade d={`M${f(nk + 1)} 66C${f(nk + 5)} 72 ${f(jx * 0.7)} 73.5 ${f(jx - a * 0.3)} 77L${f(jx * 0.55)} 79C${f(nk + 2)} 78 ${f(nk)} 73 ${f(nk + 1)} 66Z`} o={0.18} />
        <Pen at={[[2.5, 79.5], [nk * 0.9, 77], [jx * 0.55, 82], [jx * 0.78, 78]]} w={1.7} o={0.48} />
        {b.fem ? null : (
          <>
            <Shade d={`M1 109C${f(ch * 0.3)} 115 ${f(ch * 0.72)} 112 ${f(ch * 0.93)} 100C${f(ch * 0.8)} 118 ${f(ch * 0.3)} 122 1 115Z`} />
            <Pen at={[[1, 109], [ch * 0.3, 115.5], [ch * 0.72, 113], [ch * 0.93, 101]]} w={2.1} o={0.54} />
            <Lit d={`M${f(ch * 0.2)} 90C${f(ch * 0.4)} 85 ${f(ch * 0.7)} 87 ${f(ch * 0.74)} 94C${f(ch * 0.6)} 98 ${f(ch * 0.3)} 98 ${f(ch * 0.2)} 90Z`} o={0.09} />
          </>
        )}
      </Both>
      {b.fem ? null : <Pen at={[[0, 84], [0.4, 92], [0.4, 100], [0, 110]]} o={0.24 + 0.24 * def} />}
    </>
  );
}

/** Pectoraux, abdos et plis sous le tissu. `k` : 1 près du corps, moins pour un tissu ample. */
function Reliefs({ b, k, chest = true }: { b: Body; k: number; chest?: boolean }) {
  const { ch, wa, hi, def } = b;
  const abs = b.round ? 0 : (0.1 + 0.34 * def) * k;
  return (
    <>
      <Both>
        {!chest ? null : b.fem ? (
          <>
            <Pen at={[[ch * 0.95, 101], [ch * 0.8, 108], [ch * 0.62, 111], [ch * 0.42, 111.5]]} o={0.5 * k} />
            <Shade d={`M${f(ch * 0.93)} 103C${f(ch * 0.8)} 110 ${f(ch * 0.6)} 112 ${f(ch * 0.44)} 112C${f(ch * 0.62)} 116 ${f(ch * 0.85)} 113 ${f(ch * 0.97)} 108Z`} o={0.24 * k} />
          </>
        ) : (
          <>
            <Shade d={`M2 111C${f(ch * 0.3)} 116 ${f(ch * 0.7)} 113.5 ${f(ch * 0.9)} 103C${f(ch * 0.78)} 119 ${f(ch * 0.32)} 123 2 116Z`} o={0.24 * k} />
            <Pen at={[[2, 111], [ch * 0.3, 116.5], [ch * 0.7, 114], [ch * 0.9, 102]]} w={1.9} o={0.52 * k} />
            <Lit d={`M${f(ch * 0.22)} 101C${f(ch * 0.4)} 97 ${f(ch * 0.62)} 98 ${f(ch * 0.66)} 103C${f(ch * 0.5)} 107 ${f(ch * 0.3)} 107 ${f(ch * 0.22)} 101Z`} />
          </>
        )}
        <Pen at={[[2.5, 130.5], [wa * 0.2, 132.5], [wa * 0.36, 131.5], [wa * 0.46, 128.5]]} w={1.4} o={abs} />
        <Pen at={[[2.5, 142], [wa * 0.2, 144], [wa * 0.36, 143], [wa * 0.45, 140]]} w={1.4} o={abs} />
        <Pen at={[[wa * 0.56, 122], [wa * 0.46, 134], [wa * 0.5, 148], [wa * 0.36, 160]]} w={1.4} o={abs * 0.9} />
        <Pen at={[[hi * 0.95, 168], [hi * 0.7, 171], [hi * 0.5, 169], [hi * 0.3, 171]]} o={0.38} />
        <Pen at={[[wa * 0.98, 146], [wa * 0.8, 151], [wa * 0.7, 151], [wa * 0.55, 149]]} w={1.4} o={0.33} />
      </Both>
      <Pen at={[[0, 120], [0.5, 132], [0.5, 146], [0, 158]]} o={abs} />
      {b.round ? <Pen at={[[-wa * 0.6, 156], [-wa * 0.3, 164], [wa * 0.3, 164], [wa * 0.6, 156]]} w={1.8} o={0.36} /> : null}
    </>
  );
}

/** Ombre du flanc, d'un seul côté : la lumière vient de la gauche. */
function flank(s: Station[], grow: number) {
  const e = s.map((p) => [p[3] + grow - 0.8, p[1]]);
  const n = e.length;
  return toPath([...e, ...e.map(([x, y], i) => [x * (1 - 0.5 * Math.sin((Math.min(1, i / (n * 0.55)) * Math.PI) / 2)), y]).reverse()]);
}

const BARE = ['debardeur', 'bicolore', 'marin', 'basket', 'stringer', 'cuirasse'];

function Tank({ look, b }: { look: Look; b: Body }) {
  const kind = look.top;
  const plate = kind === 'cuirasse';
  const color = plate ? BRONZE : colorOf(look, 'topColor');
  const trim = plate ? GOLD : stripe(color);
  const { nk, ch, jx, arm: a, hi } = b;
  const thin = kind === 'stringer';
  const [from, to] = [nk + (thin ? 4 : 3.5), nk + (thin ? 8 : b.fem ? 9 : 12.5)];
  const [low, join] = [thin ? 112 : plate ? 84 : 94.5, thin ? 116 : 107];
  const arx = jx - a * 0.62;
  const neck = `M0 ${low}C${f(nk * 0.75)} ${low - 1} ${f(from - 1)} ${thin ? 96 : plate ? 79 : 86} ${f(from)} 72.2`;
  const side = `C${f(thin ? to + 1 : arx)} 84 ${f(thin ? to + 4 : arx - 1)} 95 ${f(ch + 0.8)} ${join}`;
  const edge = `${neck}C${f(from + 1.5)} 71.6 ${f(to - 2)} 72.6 ${f(to)} 73.6${side}`;
  const s = cut(b.torso, join - 0.8, 177);
  const last = s[s.length - 1][3] + 1.2;
  const edges = s.map((p) => [p[3] + 1.2, p[1]]);
  return (
    <>
      <Both><Path d={`${edge}L0 ${join + 8}Z`} fill={color} /></Both>
      <Path d={band(s, -1, 1, 1.2)} fill={color} />
      {kind === 'marin' ? [113, 125, 137, 149, 161].map((y) => <Path key={y} d={band(cut(s, y, y + 5.5), -1, 1, 0.6)} fill={trim} />) : null}
      {kind === 'marin' ? <Both><Path d={`M0 100.5H${f(arx - 3)}L${f(ch - 1)} 106H0Z`} fill={trim} /></Both> : null}
      {kind === 'bicolore' ? <Both><Path d={band(s, 0.68, 1, 0.6)} fill={trim} /></Both> : null}
      {kind === 'basket' ? <><Line d="M-9 121H9L0 150" color={trim} w={5} /><Path d={band(cut(s, 171, 176.4), -1, 1, 0.6)} fill={trim} /></> : null}
      <Shade d={flank(s, 1.2)} />
      <Reliefs b={b} k={1} chest={!thin || b.fem} />
      {plate ? (
        <>
          <Both><Lit d={almond(cut(b.torso, 108, 170), 116, 160, -0.5, 0.16)} o={0.22} /></Both>
          <Path d={band(cut(s, 170, 176.6), -1, 1, 1.2)} fill={GOLD} {...ink(1.3)} />
          <Circle cx={0} cy={97} r={6} fill={GOLD} {...ink(1.4)} /><Circle cx={0} cy={97} r={2.4} fill="#C23B33" {...ink(1)} />
        </>
      ) : null}
      <Both>
        {kind === 'debardeur' || thin ? null : <Path d={edge} fill="none" stroke={trim} strokeWidth={4.6} />}
        <Path d={edge} fill="none" {...ink(1.6)} />
        <Path d={toLine(edges)} fill="none" {...ink()} />
      </Both>
      <Path d={`M${f(-last)} 177C${f(-hi * 0.4)} 179 ${f(hi * 0.4)} 179 ${f(last)} 177`} fill={color} {...ink()} />
    </>
  );
}

function Shirt({ look, b }: { look: Look; b: Body }) {
  const color = colorOf(look, 'topColor');
  const detail = line(color);
  const kind = look.top;
  const [grow, hem, k] = ({ capuche: [3.4, 181, 0], veste: [2.8, 181, 0], kimono: [3, 200, 0], compression: [0.5, 179, 1], heros: [0.5, 179, 1], spatial: [3.6, 181, 0] } as Record<string, number[]>)[kind] ?? [1.8, 180, 0.62];
  const s = cut(b.torso, 66, hem);
  const { nk, wa, hi } = b;
  return (
    <>
      <Path d={band(s, -1, 1, grow)} fill={color} {...ink()} />
      {kind === 'raye' ? [92, 105, 118, 131, 144, 157, 170].map((y) => <Path key={y} d={band(cut(s, y, y + 4.5), -1, 1, grow - 0.8)} fill={detail} />) : null}
      {kind === 'compression' ? <Both><Path d={band(cut(s, 104, hem), 0.7, 0.82, 0)} fill={detail} /></Both> : null}
      <Shade d={flank(cut(b.torso, 100, hem), grow)} />
      {k ? <Reliefs b={b} k={k} /> : (
        <Both>
          <Pen at={[[b.ch * 0.95, 106], [b.ch * 0.75, 113], [b.ch * 0.5, 115], [b.ch * 0.25, 113]]} w={1.8} o={0.4} />
          <Pen at={[[wa * 1.02, 140], [wa * 0.8, 147], [wa * 0.65, 148], [wa * 0.45, 146]]} o={0.38} />
          <Pen at={[[wa * 1.04, 154], [wa * 0.85, 161], [wa * 0.7, 162], [wa * 0.5, 161]]} w={1.6} o={0.38} />
        </Both>
      )}
      {kind === 'veste' ? <Line d={`M0 78V${hem - 1}`} color={detail} w={2.2} /> : null}
      {kind === 'capuche' ? <Path d={`M${f(-wa * 0.8)} 172L${f(-wa * 0.5)} 150H${f(wa * 0.5)}L${f(wa * 0.8)} 172Z`} fill={tone(color, isDark(color) ? 0.08 : -0.08)} {...ink(1.4)} /> : null}
      {kind === 'capuche' || kind === 'veste' ? <Path d={band(cut(b.torso, hem - 7, hem), -1, 1, grow)} fill={detail} {...ink(1.5)} /> : null}
      {kind === 'heros' ? (
        <>
          <Path d="M-12 87H12L14.5 95C13 106 6 113 0 117C-6 113 -13 106 -14.5 95Z" fill={GOLD} {...ink(1.7)} />
          <Path d="M3.4 90L-6.6 103.4H-1.2L-3.4 113L6.8 99.4H1.2Z" fill={tone(color, -0.1)} {...ink(1.1)} />
        </>
      ) : null}
      {kind === 'spatial' ? (
        <>
          <Path d={band(cut(b.torso, 156, 163), -1, 1, grow + 0.6)} fill={METAL} {...ink(1.5)} />
          <Both><Path d={`M12 110C${f(wa * 0.8)} 108 ${f(wa * 0.9)} 128 ${f(wa * 0.72)} 156`} fill="none" stroke={INK} strokeWidth={5} /><Line d={`M12 110C${f(wa * 0.8)} 108 ${f(wa * 0.9)} 128 ${f(wa * 0.72)} 156`} color={METAL} w={2.6} /></Both>
          <Rect x={-14} y={102} width={28} height={21} rx={3.4} fill="#E4E8E5" {...ink(1.6)} />
          <Path d="M8 103H11C13 103 13.2 104 13.2 105V120C13.2 121.6 12.4 122.2 11 122.2H4C7 118 8 110 8 103Z" fill="#000000" opacity={0.14} />
          <Rect x={-10.5} y={105.5} width={12} height={7} rx={1.4} fill="#26302C" /><Line d="M-9 109.6L-6.4 107.6L-4 110.6L-1 107.6" color="#39F08A" w={1.2} />
          {['#C23B33', GOLD, '#2BD98A'].map((x, i) => <Circle key={x} cx={-8 + i * 6} cy={117.6} r={2} fill={x} {...ink(0.9)} />)}
          <Circle cx={8} cy={109} r={3} fill={METAL} {...ink(1.1)} />
        </>
      ) : null}
      {kind === 'kimono' ? (
        <>
          <Pen at={[[hi * 0.1, 168], [hi * 0.2, 180], [hi * 0.3, 190], [hi * 0.34, 199]]} o={0.5} />
          <Path d={`M${f(nk + 2)} 66L${f(-wa * 0.34)} 150`} stroke={INK} strokeWidth={9} /><Path d={`M${f(nk + 2)} 66L${f(-wa * 0.34)} 150`} stroke={tone(color, isDark(color) ? 0.2 : -0.08)} strokeWidth={6.4} />
          <Path d={`M${f(-nk - 2)} 66L${f(wa * 0.34)} 150`} stroke={INK} strokeWidth={9} /><Path d={`M${f(-nk - 2)} 66L${f(wa * 0.34)} 150`} stroke={tone(color, isDark(color) ? 0.2 : -0.08)} strokeWidth={6.4} />
          <Path d={band(cut(b.torso, 147, 158), -1, 1, grow + 0.6)} fill="#2A2624" {...ink(1.4)} />
          <Path d="M-3 152L-11 178L-5 180L1 158L7 180L13 177L5 152Z" fill="#2A2624" {...ink(1.4)} />
        </>
      ) : null}
    </>
  );
}

function Neck({ look, b }: { look: Look; b: Body }) {
  const skin = colorOf(look, 'skin');
  const color = colorOf(look, 'topColor');
  const detail = line(color);
  const { nk } = b;
  const kind = look.top;
  const bare = BARE.includes(kind);
  // Échancrure du col : elle descend jusqu'à `low`.
  const suit = kind === 'compression' || kind === 'heros';
  const low = suit ? 72 : kind === 'kimono' ? 92 : kind === 'veste' ? 82 : 81;
  const w = nk + (suit ? 0.6 : 2.4);
  const collar = kind === 'kimono' ? `M${f(-w)} 65L0 ${low + 6}L${f(w)} 65` : `M${f(-w)} 65C${f(-w * 0.8)} ${low + 1} ${f(w * 0.8)} ${low + 1} ${f(w)} 65`;
  return (
    <>
      {bare ? null : <Path d={`${collar}L${f(nk)} 58H${f(-nk)}Z`} fill={skin} />}
      <Path d={`M${f(-nk)} 48H${f(nk)}V62C${f(nk + 0.3)} 68 ${f(nk * 0.7)} ${bare ? 74 : 70} 3 ${bare ? 79 : 74}H-3C${f(-nk * 0.7)} ${bare ? 74 : 70} ${f(-nk - 0.3)} 68 ${f(-nk)} 62Z`} fill={skin} />
      <Shade d={`M${f(-nk)} 55H${f(nk)}V63C${f(nk * 0.5)} 69 ${f(-nk * 0.3)} 68 ${f(-nk)} 60Z`} o={0.32} />
      <Both>
        <Line d={`M${f(nk)} 54V62C${f(nk + 0.2)} 65 ${f(nk + 1)} 66.6 ${f(nk + 2)} 68`} w={1.6} />
        {suit ? null : <Pen at={[[nk * 0.82, 62], [nk * 0.62, 69], [nk * 0.4, bare ? 75 : 73], [2.2, bare ? 79.5 : 76]]} w={1.7} o={0.5} />}
      </Both>
      {kind === 'tshirt' || kind === 'raye' || kind === 'manches' || suit ? <><Path d={collar} fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" /><Path d={collar} fill="none" stroke={detail} strokeWidth={2.4} strokeLinecap="round" /></> : null}
      {kind === 'spatial' ? <><Path d={`M${f(-nk - 6)} 63C${f(-nk)} 77 ${f(nk)} 77 ${f(nk + 6)} 63`} fill="none" stroke={INK} strokeWidth={10.6} strokeLinecap="round" /><Path d={`M${f(-nk - 6)} 63C${f(-nk)} 77 ${f(nk)} 77 ${f(nk + 6)} 63`} fill="none" stroke={METAL} strokeWidth={7.4} strokeLinecap="round" /></> : null}
      {kind === 'veste' ? <Both><Path d={`M${f(nk - 0.4)} 58L${f(nk + 6)} 69L0 90V79Z`} fill={detail} {...ink(1.5)} /></Both> : null}
      {kind === 'capuche' ? (
        <>
          <Both><Path d={`M${f(nk)} 57C${f(nk + 8)} 60 ${f(nk + 11)} 68 ${f(nk + 9)} 76C${f(nk + 4)} 87 5 89 0 89V79C5 79 ${f(nk - 1)} 72 ${f(nk)} 57Z`} fill={tone(color, isDark(color) ? 0.1 : -0.1)} {...ink(1.6)} /></Both>
          <Line d="M-5 87L-6 106M5 87L6 103" w={3} /><Line d="M-5 87L-6 106M5 87L6 103" color="#F3F5F2" w={1.4} />
        </>
      ) : null}
    </>
  );
}

function Extras({ look, b }: { look: Look; b: Body }) {
  const { nk } = b;
  if (look.extra === 'ceinture') return (
    <>
      <Path d={band(cut(b.torso, 140, 158), -1, 1, 4)} fill="#8A5630" {...ink()} />
      <Shade d={flank(cut(b.torso, 140, 158), 4)} />
      <Path d={band(cut(b.torso, 142.6, 144), -1, 1, 3.2)} fill="#C08A55" /><Path d={band(cut(b.torso, 154, 155.4), -1, 1, 3.2)} fill="#C08A55" />
      <Rect x={-8} y={141.5} width={16} height={15} rx={2.4} fill="none" stroke={INK} strokeWidth={5} /><Rect x={-8} y={141.5} width={16} height={15} rx={2.4} fill="none" stroke={GOLD} strokeWidth={2.6} />
    </>
  );
  if (look.extra === 'serviette') return (
    <Both>
      <Path d={`M${f(nk - 1)} 59C${f(nk + 7)} 61 ${f(nk + 10)} 69 ${f(nk + 9.5)} 78L${f(nk + 8)} 131H${f(nk - 5)}L${f(nk - 4)} 84C${f(nk - 4)} 76 ${f(nk - 3)} 67 ${f(nk - 1)} 59Z`} fill="#F3F5F2" {...ink()} />
      <Path d={`M${f(nk + 8.3)} 116L${f(nk + 8.1)} 122H${f(nk - 4.8)}V116Z`} fill="#0C7F4D" />
      <Shade d={`M${f(nk + 9)} 74L${f(nk + 7.4)} 130H${f(nk + 3)}L${f(nk + 4)} 80Z`} o={0.14} />
    </Both>
  );
  if (look.extra === 'ecu') {
    const [x, y] = [b.ax(160) + 3, 163];
    return (
      <>
        <Circle cx={x} cy={y} r={26} fill={GOLD} {...ink(1.8)} />
        <Circle cx={x} cy={y} r={21.5} fill={colorOf(look, 'headColor')} {...ink(1.4)} />
        {[0, 45, 90, 135].map((a) => <Path key={a} transform={`rotate(${a} ${f(x)} ${y})`} d={`M${f(x)} ${y - 20}L${f(x + 3.4)} ${y}L${f(x)} ${y + 20}L${f(x - 3.4)} ${y}Z`} fill={GOLD} {...ink(0.9)} />)}
        <Circle cx={x} cy={y} r={7} fill={BRONZE} {...ink(1.5)} /><Circle cx={x - 2} cy={y - 2.2} r={2} fill="#FFF3C4" />
        <Shade d={`M${f(x + 13)} ${y - 21.6}A25.2 25.2 0 0 1 ${f(x - 13)} ${y + 21.6}A29 29 0 0 0 ${f(x + 13)} ${y - 21.6}Z`} o={0.26} />
      </>
    );
  }
  if (look.extra === 'medaille') return (
    <>
      <Path d={`M${f(-nk - 3)} 69L0 112L${f(nk + 3)} 69`} stroke={INK} strokeWidth={6.4} fill="none" strokeLinejoin="round" />
      <Path d={`M${f(-nk - 3)} 69L0 112L${f(nk + 3)} 69`} stroke="#C23B33" strokeWidth={3.8} fill="none" strokeLinejoin="round" />
      <Circle cx={0} cy={118} r={9} fill={GOLD} {...ink(1.6)} />
      <Path d="M5 111.5A8.2 8.2 0 0 1 -4 125.2A9 9 0 0 0 5 111.5Z" fill="#D39E12" />
      <Path d="M0 112L1.8 116.2L6.2 116.5L2.8 119.4L3.9 123.7L0 121.3L-3.9 123.7L-2.8 119.4L-6.2 116.5L-1.8 116.2Z" fill="#FFF3C4" />
    </>
  );
  return null;
}

// ---------------------------------------------------------------- Tête

/** La tête est dessinée dans son propre repère, plus grand, puis réduite. Yeux à y = 70, menton à y = 111. */
const HEAD = 'translate(0 -7.6) scale(0.62)';
/** Calotte de cheveux : dessus de la tête, puis ligne d'implantation donnée par `hairline`. */
const cap = (top: number, hairline: string, side = 66) =>
  `M-30.5 ${side}C-34 ${top + 14} -21 ${top} 0 ${top}C21 ${top} 34 ${top + 14} 30.5 ${side}${hairline}Z`;
const BACK_LINE = 'L27.5 62C27 51 17 44.5 0 44.5C-17 44.5 -27 51 -27.5 62';
const SHAVED = 'M-27.2 70L-27.4 58C-28.2 40.6 -18 29.8 0 29.8C18 29.8 28.2 40.6 27.4 58L27.2 70C27 56 26 51 21 47C10 44 -10 44 -21 47C-26 51 -27 56 -27.2 70Z';
const HATS = ['casquette', 'bonnet', 'gladiateur', 'spatial'];

/** Plusieurs ronds avec un seul contour autour de l'ensemble. */
const Clump = ({ at, color, r }: { at: number[][]; color: string; r?: number }) => (
  <>
    {at.map(([x, y, own], i) => <Circle key={i} cx={x} cy={y} r={(own ?? r ?? 10) + 1} fill={INK} />)}
    {at.map(([x, y, own], i) => <Circle key={i} cx={x} cy={y} r={(own ?? r ?? 10) - 1} fill={color} />)}
  </>
);

function HairBack({ look, color }: { look: Look; color: string }) {
  if (look.head === 'hijab' || look.head === 'spatial') return null;
  const dark = tone(color, -0.25);
  const hat = HATS.includes(look.head);
  switch (look.hair) {
    case 'long': return <Path d="M-31 54C-38 84 -42 130 -36 162C-24 172 -12 166 -8 150H8C12 166 24 172 36 162C42 130 38 84 31 54Z" fill={dark} {...ink(2)} />;
    case 'carre': return <Path d="M-32 54C-38 78 -40 98 -35 113C-26 118 -18 114 -14 108H14C18 114 26 118 35 113C40 98 38 78 32 54Z" fill={dark} {...ink(2)} />;
    case 'queue': return <Path d="M8 26C30 20 42 36 40 60C39 84 46 104 34 132C28 122 32 104 28 90C26 70 22 50 8 42Z" fill={dark} {...ink(2)} />;
    case 'chignon': return hat ? null : <><Circle cx={0} cy={17} r={13.5} fill={color} {...ink(2)} /><Line d="M-9 16C-4 9 6 9 10 16M-8 23C-3 17 5 17 9 23" color={dark} w={1.8} /></>;
    case 'afro': return hat ? <Clump at={[[-31, 72], [31, 72]]} r={14} color={dark} /> : <Clump at={[[0, 46, 44], [-38, 32], [-24, 12], [-8, 3], [9, 3], [25, 12], [38, 32], [44, 52], [-44, 52], [-40, 71], [40, 71]]} r={11} color={color} />;
    case 'dreads': return <>{[-36, -30, -23, 23, 30, 36].map((x, i) => <Rect key={x} x={x - 4.2} y={48} width={8.4} height={[70, 82, 74, 78, 84, 68][i]} rx={4.2} fill={i % 2 ? color : dark} {...ink(1.8)} />)}</>;
    default: return null;
  }
}

function HairFront({ look, color }: { look: Look; color: string }) {
  if (look.head === 'hijab' || look.hair === 'chauve') return null;
  const dark = tone(color, -0.28);
  const pale = tone(color, 0.18);
  const strand = (d: string) => <Line d={d} color={pale} w={1.7} />;
  const over = (d: string) => <Path d={d} fill={color} {...ink(1.9)} />;
  const shaved = (o: number) => <Path d={SHAVED} fill={color} opacity={o} />;
  // Sous une casquette ou un bonnet, seuls les côtés dépassent.
  if (HATS.includes(look.head))
    return look.hair === 'rase' || look.hair === 'crete' || look.hair === 'degrade' ? shaved(0.6) : over(cap(30, 'L26.5 72C27 56 20 48 0 47C-20 48 -27 56 -26.5 72', 74));
  switch (look.hair) {
    case 'rase': return shaved(0.66);
    case 'court': return <>{over('M-29.5 70C-34 46 -30 26 -14 21C-4 14 18 15 26 25C34 34 32 54 29.5 70C28.5 60 27.5 54 24 47C14 50 0 47 -8 42C-14 48 -22 50 -25 54C-28 59 -28.5 64 -29.5 70Z')}{strand('M-18 32C-10 24 2 22 14 25M-4 34C4 28 14 28 23 35M-24 42C-22 37 -19 34 -15 32')}</>;
    case 'meche': return <>{over('M-29.5 70C-35 46 -27 22 -4 17C20 11 38 30 29.5 70C28.5 60 27 53 22 46C8 56 -10 57 -24 51C-27 57 -28.5 62 -29.5 70Z')}<Path d="M22 46C8 56 -10 57 -24 51C-10 50 6 44 17 31C22 35 23 41 22 46Z" fill={dark} />{strand('M-22 36C-12 26 4 23 16 24M-20 43C-8 40 4 34 12 27')}</>;
    case 'boucle': return <><Clump color={color} at={[[-27, 60, 8], [-30, 48, 9], [-25, 35, 10], [-13, 26, 11], [2, 22, 12], [16, 26, 11], [27, 36, 10], [30, 49, 9], [27, 61, 8], [-14, 41, 9.5], [0, 39, 10], [14, 41, 9.5]]} />{strand('M-17 28C-14 22 -8 23 -8 28M6 22C8 17 15 19 14 25M-29 44C-29 38 -24 38 -22 42M20 38C22 33 28 35 27 40')}<Line d="M-8 40C-6 45 0 46 3 42M10 44C13 47 18 46 19 42M-20 43C-17 47 -13 47 -10 45" color={dark} w={1.7} /></>;
    case 'carre': return <>{over('M-34 110C-41 62 -36 20 0 20C36 20 41 62 34 110C29 106 27.5 88 27.5 60C16 52 -16 52 -27.5 60C-27.5 88 -29 106 -34 110Z')}{strand('M-20 34C-10 26 10 26 20 34M-33 62C-34 76 -34 86 -33 96')}<Line d="M31.5 62C32.5 78 32 90 31 100M-16 54V44M0 53V42M16 54V44" color={dark} w={1.7} /></>;
    case 'long': return <>{over('M-37 158C-45 112 -44 22 0 20C44 22 45 112 37 158C27 150 23 120 28 74C25 60 11 50 0 34C-11 50 -25 60 -28 74C-23 120 -27 150 -37 158Z')}{strand('M-4 26C-18 31 -30 46 -33 70M4 26C18 31 30 46 33 70M-35 90C-36 110 -35 126 -34 140')}<Line d="M31 84C30 108 32 128 35 146M-30 96C-29 114 -31 130 -33 144" color={dark} w={1.7} /></>;
    case 'queue': return <>{over('M-29.5 68C-33 40 -20 22 1 22C22 22 33 40 29.5 68C28.5 56 24 46 10 41C-4 45 -22 48 -26 58C-28 62 -29 65 -29.5 68Z')}{strand('M-22 46C-14 35 0 30 14 31M-12 45C-2 36 8 34 20 38')}</>;
    case 'chignon': return <>{over(cap(24, BACK_LINE))}{strand('M-20 42C-16 35 -8 30 -4 29M20 42C16 35 8 30 4 29')}</>;
    case 'degrade': return <>{shaved(0.45)}{over('M-28 47C-32 30 -29 12 -18 11H18C29 12 32 30 28 47C18 43.5 -18 43.5 -28 47Z')}{strand('M-19 18H12')}<Line d="M-18 42V34M-6 41V31M6 41V33M18 42V32" color={dark} w={1.7} /></>;
    case 'afro': return <><Path d={cap(20, 'L27.4 68C27 54 20 47 0 47C-20 47 -27 54 -27.4 68', 70)} fill={color} /><Path d="M27.4 68C27 54 20 47 0 47C-20 47 -27 54 -27.4 68" fill="none" {...ink(1.9)} />{strand('M-24 18C-15 8 -4 5 6 6M-37 40C-36 32 -34 27 -31 24')}<Line d="M22 14C27 17 31 21 33 26M-12 32C-8 28 -3 28 0 31M10 30C14 27 19 29 20 33" color={dark} w={1.7} /></>;
    case 'tresses': return <>{over(cap(24, BACK_LINE))}{[-18, -9, 0, 9, 18].map((x) => <Line key={x} d={`M${x} ${44.6 + Math.abs(x) * 0.12}Q${x * 0.9} 36 ${x * 0.55} 26`} color={dark} w={2.2} />)}
      <Both>{[0, 1, 2, 3, 4, 5, 6].map((i) => <Ellipse key={i} cx={33 + i * 0.6} cy={72 + i * 10} rx={6.6 - i * 0.3} ry={6.8} fill={i % 2 ? dark : color} {...ink(1.8)} />)}<Rect x={32.6} y={136} width={8} height={5.4} rx={2} fill={GOLD} {...ink(1.4)} /></Both></>;
    case 'dreads': return <>{over(cap(22, BACK_LINE))}{[-24, -14, -4, 6, 16, 25].map((x, i) => <Line key={x} d={`M${x * 0.4} 25Q${x} 30 ${x * 1.1} ${43 + Math.abs(x) * 0.4}`} color={i % 2 ? dark : pale} w={i % 2 ? 5 : 1.8} />)}</>;
    case 'crete': return <>{shaved(0.35)}{over('M-10 48C-14 34 -17 22 -14 8L-7 16L-5 -1L1 11L6 -3L8 12L15 6C17 22 13 38 10 48C4 44 -4 44 -10 48Z')}{strand('M-7 22L-5 38M1 19V37M8 21L6 38')}</>;
    default: return null;
  }
}

const FULL = 'M-28 70C-27.5 76 -27.5 78 -27.5 80C-27 91 -20 100 -12 107.5C-7 112.5 7 112.5 12 107.5C20 100 27 91 27.5 80C27.5 78 27.5 76 28 70C26 78 23 84 16 86.5C11 88.5 5 87.8 0 88.8C-5 87.8 -11 88.5 -16 86.5C-23 84 -26 78 -28 70Z';

/** Barbe posée sous la bouche. */
function Beard({ kind, color }: { kind: string; color: string }) {
  const dark = tone(color, -0.28);
  switch (kind) {
    case 'naissante': return <Path d={FULL} fill={color} opacity={0.28} />;
    case 'courte': return <><Path d={FULL} fill={color} {...ink(1.4)} /><Path d="M28 70C27.5 76 27.5 78 27.5 80C27 91 20 100 12 107.5C9 110 5 111 2 111C10 104 18 95 20 85C25 81 27 75 28 70Z" fill={dark} /></>;
    case 'bouc': return <Path d="M-14.5 91C-16 104 -11 119 0 120C11 119 16 104 14.5 91L10.5 92C10 104 6 103 0 103C-6 103 -10 104 -10.5 92Z" fill={color} {...ink(1.5)} />;
    case 'longue': case 'viking': return (
      <>
        <Path d="M-28 70C-32 100 -27 132 0 146C27 132 32 100 28 70C26 78 23 84 16 86.5C11 88.5 5 87.8 0 88.8C-5 87.8 -11 88.5 -16 86.5C-23 84 -26 78 -28 70Z" fill={color} {...ink(1.8)} />
        <Path d="M28 70C32 100 27 132 0 146C10 134 17 112 20 85C25 81 27 75 28 70Z" fill={dark} />
        <Line d="M-16 106C-15 118 -9 128 -5 134M-3 108V130M-23 96C-23 106 -20 114 -17 119" color={dark} w={1.8} />
        {kind === 'viking' ? <>{[0, 1, 2, 3].map((i) => <Ellipse key={i} cx={0} cy={145 + i * 9} rx={7.4 - i * 0.7} ry={6.2} fill={i % 2 ? color : dark} {...ink(1.6)} />)}<Both><Rect x={15} y={107} width={8} height={5.6} rx={2} fill={GOLD} transform="rotate(12 19 110)" {...ink(1.4)} /></Both><Rect x={-7} y={135} width={14} height={5.6} rx={2} fill={GOLD} {...ink(1.4)} /><Rect x={-5} y={175} width={10} height={5.6} rx={2} fill={GOLD} {...ink(1.4)} /></> : null}
      </>
    );
    default: return null;
  }
}

/** Moustache, par-dessus le visage. */
function Stache({ kind, color }: { kind: string; color: string }) {
  if (kind === 'moustache' || kind === 'bouc') return <Path d="M0 88.4C-5 86 -12 87.4 -15 94C-9 95.4 -4 94.6 0 93C4 94.6 9 95.4 15 94C12 87.4 5 86 0 88.4Z" fill={color} {...ink(1.4)} />;
  if (kind === 'guidon') return <Path d="M0 88C-6 85 -13 88 -16 92C-19 95 -23 93 -22 88C-27 92 -24 99.5 -17 98.5C-10 97 -4 95.4 0 92.6C4 95.4 10 97 17 98.5C24 99.5 27 92 22 88C23 93 19 95 16 92C13 88 6 85 0 88Z" fill={color} {...ink(1.4)} />;
  return null;
}

function Features({ look, skin, brow, soft }: { look: Look; skin: string; brow: string; soft: boolean }) {
  const mood = look.mood;
  const iris = colorOf(look, 'eyes');
  const hard = mood === 'determine';
  const deep = light(skin) < 390;
  const lip = soft ? tone('#B4505A', deep ? -0.2 : 0.05) : tone(skin, -0.16);
  return (
    <>
      <Both>
        <Path d={soft ? 'M6 71.5C8.5 66.6 15.5 65.6 19 69.4C16 73.6 9.5 74.6 6 71.5Z' : 'M6.3 71.3C8.8 67.6 15.4 67 18.4 70.2C15.4 73.4 9.5 74 6.3 71.3Z'} fill="#FBF8F3" />
      </Both>
      {[-12.4, 12.4].map((x) => <G key={x}><Circle cx={x} cy={70.2} r={soft ? 3.1 : 2.8} fill={iris} /><Circle cx={x} cy={70.2} r={1.4} fill="#1A1210" /><Circle cx={x + 1} cy={69} r={0.8} fill="#FFFFFF" /></G>)}
      <Both>
        <Line d={soft ? 'M5.8 71.4C8.4 66.2 15.6 65.2 19.8 68.6' : 'M6 71.2C8.6 67 15.4 66.4 18.8 69.8'} w={soft ? 2.1 : 1.8} />
        <Shade d={stroke([[9, 74.6], [12, 75.6], [15, 75], [17.4, 73]], 1.4)} o={0.3} />
        <Path
          d={soft ? 'M5.6 62.6C10 58.6 16.4 57.6 21.6 61.4C16.4 59.8 10.4 60.8 6 64.6Z' : 'M4.8 63C9.6 59 16.4 58.4 21.4 62.4L21 64.4C16 62 10 62.4 5.2 66Z'}
          fill={brow} transform={hard ? 'rotate(-13 13 62) translate(0 1.6)' : mood === 'rire' ? 'translate(0 -2)' : undefined}
        />
        <Shade d={stroke([[21, 80], [19.6, 86], [16.5, 90], [13.5, 92.5]], 1.8)} o={mood === 'calme' ? 0.18 : 0.26} />
        <Shade d={stroke([[20, 60], [23, 64], [23.5, 70], [22, 76]], 1.6)} o={0.24} />
      </Both>
      <Shade d="M1 67C2.4 76 5.6 82 6 85.6C4.6 88.8 2 89.2 0 89C3 85.4 2 76 1 67Z" />
      <Line d={soft ? 'M-4.4 86C-3 88.4 3 88.4 4.4 86' : 'M-5.4 86.2C-3.8 89 3.8 89 5.4 86.2'} color={tone(skin, -0.5)} w={1.5} />
      <Line d={soft ? 'M1.5 71C2.6 77 4.4 82 4.8 85.4' : 'M1.5 70C3 77 5.4 82 6 85.6'} w={1.2} />
      {mood === 'rire' ? (
        <>
          <Path d="M-11 93.4C-5 95.4 5 95.4 11 93.4C9.6 101.6 5 104.6 0 104.6C-5 104.6 -9.6 101.6 -11 93.4Z" fill="#6B2420" stroke={soft ? lip : INK} strokeWidth={soft ? 2.4 : 1.6} strokeLinejoin="round" />
          <Path d="M-10 94.2C-5 95.8 5 95.8 10 94.2L9 97.8C4 99 -4 99 -9 97.8Z" fill="#FFFFFF" />
        </>
      ) : mood === 'sourire' ? (
        <>
          <Path d="M-10.4 94.4C-5 95 -2 94 0 94.8C2 94 5 95 10.4 94.4C6 102.6 -6 102.6 -10.4 94.4Z" fill={lip} />
          <Line d="M-11 93.8C-6 98.8 6 98.8 11 93.8" color={tone(skin, -0.65)} w={1.5} />
        </>
      ) : (
        <>
          <Path d="M-8.6 96.6C-5 94 -2 93.4 0 94.4C2 93.4 5 94 8.6 96.6C5.4 101.4 -5.4 101.4 -8.6 96.6Z" fill={lip} />
          <Line d={hard ? 'M-9 97.4C-4 95.8 4 95.8 9 97.4' : 'M-9.4 96C-5 98 5 98 9.4 96'} color={tone(skin, -0.65)} w={hard ? 1.7 : 1.3} />
        </>
      )}
    </>
  );
}

function Glasses({ kind }: { kind: string }) {
  if (kind === 'aucune') return null;
  if (kind === 'sport') return <><Path d="M-30 63C-18 59 18 59 30 63L28 73C20 81 8 79 3 73H-3C-8 79 -20 81 -28 73Z" fill="#E8823A" {...ink(1.8)} /><Lit d="M-27 65C-16 62 -8 62 -3 63L-10 75C-18 78 -24 76 -26 71Z" o={0.35} /><Line d="M-30 63C-18 59 18 59 30 63" w={3.2} /></>;
  const sun = kind === 'soleil';
  const wire = kind === 'rondes' ? '#B98A1E' : INK;
  return (
    <>
      <Both>
        {kind === 'rondes' ? <Circle cx={12.4} cy={70.4} r={9} fill="#FFFFFF" fillOpacity={0.14} stroke={wire} strokeWidth={2.2} />
          : <Path d="M3 64H22.5C23.5 71 21 79 13 79C5.5 79 3 73.5 3 64Z" fill={sun ? '#26302C' : '#FFFFFF'} fillOpacity={sun ? 1 : 0.14} stroke={INK} strokeWidth={2.6} strokeLinejoin="round" />}
        <Line d="M22 67L29 65.4" color={wire} w={2.4} />
      </Both>
      <Line d="M-3.4 67.4C-1.5 65.8 1.5 65.8 3.4 67.4" color={wire} w={2.4} />
      {sun ? <Line d="M-19 66.5L-13 75.5M8 66.5L14 75.5" color="#FFFFFF" w={2.4} o={0.35} /> : null}
    </>
  );
}

function Headwear({ look }: { look: Look }) {
  const color = colorOf(look, 'headColor');
  const detail = line(color);
  // Une coiffure haute porte la couronne ou le casque plus haut.
  const lift = { afro: -15, degrade: -8, boucle: -7, crete: -4, chauve: 5, rase: 4 }[look.hair] ?? 0;
  const side = <Shade d="M17 22C28 26 34 38 31.5 51C28 49 24 48 20 47C23 38 22 29 17 22Z" />;
  switch (look.head) {
    case 'bandeau': return <><Path d="M-31.4 55C-22 45 22 45 31.4 55L31 44.6C22 34.6 -22 34.6 -31 44.6Z" fill={color} {...ink(1.9)} /><Line d="M-30.6 49.6C-22 40 22 40 30.6 49.6" color={isDark(color) ? '#F3F5F2' : detail} w={2.2} /></>;
    case 'casquette': return <><Path d="M-32 52C-35 28 -20 17 0 17C20 17 35 28 32 52C20 46 -20 46 -32 52Z" fill={color} {...ink(1.9)} />{side}<Line d="M0 18V45M-17 21C-20 29 -21 37 -20 45M17 21C20 29 21 37 20 45" color={detail} w={1.7} /><Circle cx={0} cy={17} r={2.8} fill={detail} {...ink(1.4)} /><Path d="M-32.6 51C-20 42 20 42 32.6 51C36 57 32 59 28 57C12 51.5 -12 51.5 -28 57C-32 59 -36 57 -32.6 51Z" fill={detail} {...ink(1.9)} /></>;
    case 'bonnet': return <><Circle cx={0} cy={10} r={8} fill="#F3F5F2" {...ink(1.8)} /><Path d="M-32 48C-36 26 -20 14 0 14C20 14 36 26 32 48Z" fill={color} {...ink(1.9)} />{side}<Line d="M-14 18L-17 41M0 15V41M14 18L17 41" color={detail} w={2} /><Rect x={-34} y={39.5} width={68} height={13.5} rx={6} fill={detail} {...ink(1.9)} /><Line d="M-20 43.5V49M-10 43.5V49M0 43.5V49M10 43.5V49M20 43.5V49" color={color} w={1.6} /></>;
    case 'casque': return <><Path d={`M-33 66C-39 ${8 + lift} 39 ${8 + lift} 33 66`} stroke={INK} strokeWidth={6.4} fill="none" /><Line d={`M-33 50C-34 ${17 + lift} -8 ${17 + lift} 6 ${22 + lift}`} color="#57645E" w={1.8} /><Both><Rect x={27} y={58} width={12} height={26} rx={6} fill="#2F3A36" {...ink(1.8)} /><Rect x={36.4} y={62} width={5.4} height={18} rx={2.7} fill="#2BD98A" {...ink(1.4)} /></Both></>;
    case 'couronne': return <G transform={`translate(0 ${lift - 4})`}><Path d="M-23 34L-26 10L-13 21L0 4L13 21L26 10L23 34C12 30 -12 30 -23 34Z" fill={GOLD} {...ink(1.9)} /><Path d="M-22.4 33C-12 29.4 12 29.4 22.4 33L21.8 28C12 24.5 -12 24.5 -21.8 28Z" fill="#D39E12" /><Path d="M25 12L22 32C18 31 15 30.4 11 30C15 26 14.6 23 13.4 21.6Z" fill="#D39E12" />{[[-26, 10], [0, 4], [26, 10]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={3.2} fill="#FFF3C4" {...ink(1.4)} />)}<Circle cx={0} cy={21} r={3.4} fill="#0C7F4D" {...ink(1.2)} /></G>;
    case 'laurier': return (
      <Both>
        <Line d={`M31 ${62 + lift * 0.3}C32 ${46 + lift * 0.6} 20 ${32 + lift} 4 ${29 + lift}`} color="#9C7410" w={2} />
        {[[31.5, 58, 100], [30, 47, 118], [25, 38, 140], [17, 32, 158], [8, 29, 172]].map(([x, y, a], i) => (
          <G key={a} transform={`translate(${x} ${y + lift * (0.3 + 0.175 * i)}) rotate(${a})`}>
            {[-32, 32].map((r) => <Path key={r} transform={`rotate(${r})`} d="M0 0C3.6 -5 10 -4.6 13.4 0C10 4.6 3.6 5 0 0Z" fill={r < 0 ? GOLD : '#DDA91C'} {...ink(1.3)} />)}
          </G>
        ))}
      </Both>
    );
    case 'masque': return (
      <>
        <Path
          d="M-29.4 61C-20 54.5 -8 58 0 63C8 58 20 54.5 29.4 61C30.4 72 26 82 14 82.4C7 82 3.4 77 0 75.6C-3.4 77 -7 82 -14 82.4C-26 82 -30.4 72 -29.4 61ZM5.6 71.6C8.4 65.6 16 64.8 20.4 69.4C16.6 75.4 9 76 5.6 71.6ZM-5.6 71.6C-8.4 65.6 -16 64.8 -20.4 69.4C-16.6 75.4 -9 76 -5.6 71.6Z"
          fill={color} fillRule="evenodd" {...ink(1.9)} />
        <Shade d="M23 59.4C26 59.4 28 60.4 28.6 61.4C29.4 71 26 80.6 15 81.6C21 77 24.6 70 23 59.4Z" />
        <Lit d="M-26 62.4C-20 59 -12 59.6 -6 62.4C-12 62.4 -20 63 -25.6 67Z" o={0.3} />
      </>
    );
    case 'gladiateur': return (
      <>
        <Path d="M-38 32C-37 -7 37 -7 38 32L28 31C22 12 -22 12 -28 31Z" fill={color} {...ink(2)} />
        <Line d="M-33 22L-27 25M-27 12L-22 18M-17 5L-14 13M-6 2L-5 11M6 2L5 11M17 5L14 13M27 12L22 18M33 22L27 25" color={tone(color, -0.3)} w={2} />
        <Path d="M-33 64C-37 30 -20 15 0 15C20 15 37 30 33 64L27.6 60C20 51.6 4 52 3.4 56L2.4 77L0 80L-2.4 77L-3.4 56C-4 52 -20 51.6 -27.6 60Z" fill={BRONZE} {...ink(2)} />
        <Shade d="M17 20C28 25 35 38 32.4 61C29 57 24 54.6 20 53.6C24 42 23 29 17 20Z" />
        <Lit d="M-22 28C-18 22 -10 19 -5 19.4C-12 24 -17 31 -19 41C-24 40 -25 33 -22 28Z" o={0.35} />
        <Path d="M-34 50C-22 41 22 41 34 50L33.4 58C22 48.6 -22 48.6 -33.4 58Z" fill={GOLD} {...ink(1.6)} />
        <Both>
          <Path d="M33.4 58L26.6 60C27 74 24 86 15 97C27 96 35 82 33.4 58Z" fill={BRONZE} {...ink(1.8)} />
          <Circle cx={29.4} cy={64} r={2.4} fill={GOLD} {...ink(1.1)} />
        </Both>
      </>
    );
    case 'spatial': return (
      <>
        <Both><Rect x={42} y={56} width={11} height={25} rx={5} fill={color} {...ink(1.8)} /></Both>
        <Ellipse cx={0} cy={67} rx={39} ry={46} fill="#8FD3E8" opacity={0.16} />
        <Path d="M0 10C30 10 49 34 49 68C49 100 30 124 0 124C-30 124 -49 100 -49 68C-49 34 -30 10 0 10ZM0 22C-24 22 -39 42 -39 68C-39 94 -24 113 0 113C24 113 39 94 39 68C39 42 24 22 0 22Z" fill="#F3F5F2" fillRule="evenodd" {...ink(2)} />
        <Shade d="M22 16C39 24 48.4 44 48.4 68C48.4 98 31 122 4 123.4L3 113C25 112 39 94 39 68C39 48 31 32 18 25.6Z" o={0.16} />
        <Path d="M-7 10.6C-3 10 3 10 7 10.6L6 22.4C3 22 -3 22 -6 22.4Z" fill={color} {...ink(1.4)} />
        <Path d="M-32 52C-30 40 -23 31 -14 27.4C-18 34 -24 42 -26 54C-27 60 -33 59 -32 52Z" fill="#FFFFFF" opacity={0.7} />
        <Circle cx={-29} cy={69} r={3} fill="#FFFFFF" opacity={0.7} />
      </>
    );
    case 'hijab': return (
      <>
        <Path d="M0 19C27 19 38 42 36 70C35 92 38 112 50 128C28 152 -28 152 -50 128C-38 112 -35 92 -36 70C-38 42 -27 19 0 19ZM0 42C-16 42 -26 50 -26 68C-26 88 -19 100 -11 107C-5 111.5 5 111.5 11 107C19 100 26 88 26 68C26 50 16 42 0 42Z" fill={color} fillRule="evenodd" {...ink(2)} />
        <Shade d="M20 26C34 36 37 52 35.4 72C35 92 38 112 49 127.6C38 138 24 143 10 145C26 130 31 112 30 96C32 82 33 72 31 58C30 44 27 34 20 26Z" />
        <Line d="M-31 104C-14 123 14 124 34 110M-25 124C-6 133 12 133 27 125M-20 36C-12 30 2 27 13 30" color={detail} w={2} />
      </>
    );
    default: return null;
  }
}

function Head({ look }: { look: Look }) {
  const skin = colorOf(look, 'skin');
  const hair = colorOf(look, 'hairColor');
  // Traits plus fins avec les hanches marquées, sauf avec une barbe.
  const soft = look.shape === 'hanches' && look.beard === 'aucune';
  const brow = look.hairColor === 'platine' || look.hairColor === 'gris' ? tone(hair, -0.4) : isDark(skin) ? '#120C0A' : tone(hair, -0.2);
  const jaw = soft ? 'L26.5 76C25.5 90 15 101 8 107.5C4 111 -4 111 -8 107.5C-15 101 -25.5 90 -26.5 76' : 'L27.5 79C27 91 20 100 12 107.5C7 111.8 -7 111.8 -12 107.5C-20 100 -27 91 -27.5 79';
  return (
    <G transform={HEAD}>
      <Both>
        <Path d="M27 66C31 62 35.5 65 34.5 72C34 79 30.5 84 27 82Z" fill={skin} {...ink(1.8)} />
        <Line d="M29.5 69C32 69 32 74 30 77" color={tone(skin, -0.3)} w={1.4} />
      </Both>
      <Path d={`M-28 58C-29 40 -18 29 0 29C18 29 29 40 28 58${jaw}Z`} fill={skin} {...ink(2)} />
      <Shade d={soft
        ? 'M28 58L26.5 76C25.5 90 15 101 8 107.5C5 110 2 110.3 0 110.3C8 104 17 94 19 82C20 74 22 68 21 58C20 48 17 40 12 32C22 36 29 45 28 58Z'
        : 'M28 58L27.5 79C27 91 20 100 12 107.5C9 110 4 111 0 111C9 104 17 96 19 84C20 76 22 68 21 58C20 48 17 40 12 32C22 36 29 45 28 58Z'} o={0.22} />
      <Beard kind={look.beard} color={hair} />
      <Features look={look} skin={skin} brow={brow} soft={soft} />
      <Stache kind={look.beard} color={hair} />
      <HairFront look={look} color={hair} />
      {/* Les lunettes se portent sur le masque, et sous le reste. */}
      {look.head === 'masque' ? <Headwear look={look} /> : null}
      <Glasses kind={look.glasses} />
      {look.head === 'masque' ? null : <Headwear look={look} />}
    </G>
  );
}

// ---------------------------------------------------------------- Décors

/** Les décors débordent du cadre : ils remplissent la carte quelle que soit sa largeur. */
function Decor({ id }: { id: string }) {
  const bg = itemOf('decor', id)?.color ?? '#CBE9D8';
  const floor = (color: string, y = 338) => <Rect x={-600} y={y} width={1200} height={300} fill={color} />;
  const xs = [-3, -2, -1, 0, 1, 2, 3];
  switch (id) {
    case 'salle': return (
      <>
        {xs.map((i) => <Rect key={i} x={i * 120 - 46} y={40} width={92} height={120} rx={4} fill="#35564C" />)}
        {xs.map((i) => <Path key={i} d={`M${i * 120 - 30} 150L${i * 120 + 20} 50H${i * 120 + 34}L${i * 120 - 16} 150Z`} fill="#4A7165" opacity={0.5} />)}
        <Rect x={-600} y={226} width={1200} height={7} fill="#14241F" />
        <Rect x={-600} y={286} width={1200} height={7} fill="#14241F" />
        {[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].flatMap((i) => [212, 272].map((y, k) => (
          <G key={`${i}${y}`}>
            <Rect x={i * 44 - 14} y={y - 2} width={28} height={5} fill="#A9B8B0" />
            {[-16, 8].map((dx) => <Rect key={dx} x={i * 44 + dx} y={y - 12} width={8} height={26} rx={3} fill={(i + k) % 2 ? '#2BD98A' : '#F2C230'} />)}
          </G>
        )))}
        {floor('#1A2E28')}
      </>
    );
    case 'coucher': return (
      <>
        <Rect x={-600} y={-300} width={1200} height={460} fill="#F08A5D" />
        <Rect x={-600} y={100} width={1200} height={90} fill="#F6B27A" />
        <Rect x={-600} y={180} width={1200} height={100} fill="#FAD49B" />
        <Circle cx={62} cy={196} r={46} fill="#FFF0C2" />
        <Path d="M-600 250C-300 226 -200 262 -60 246C60 232 180 262 600 240V700H-600Z" fill="#B4577A" />
        <Path d="M-600 300C-240 270 -100 300 60 290C200 282 300 300 600 286V700H-600Z" fill="#6E3A68" />
        {floor('#4B2A52')}
      </>
    );
    case 'montagne': return (
      <>
        <Circle cx={-78} cy={62} r={20} fill="#FFF3C4" />
        <Path d="M-600 330L-330 150L-240 210L-120 92L-20 190L90 70L200 200L320 130L600 330Z" fill="#7FA9B8" />
        <Path d="M-120 92L-150 122L-132 118L-118 130L-104 116L-92 120ZM90 70L58 106L78 102L92 116L106 102L122 108Z" fill="#FFFFFF" />
        <Path d="M-600 340L-260 230L-110 290L60 220L240 292L600 240V500H-600Z" fill="#3E7F67" />
        {floor('#2C6550')}
      </>
    );
    case 'podium': return (
      <>
        {[-2, -1, 0, 1, 2].map((i) => <Path key={i} d={`M${i * 70} -60L${i * 130 - 50} 400H${i * 130 + 50}Z`} fill="#2BD98A" opacity={0.1} />)}
        {[[-110, 60], [-74, 150], [-120, 220], [92, 40], [118, 130], [84, 230], [-60, 30], [60, 96]].map(([x, y], i) => <Rect key={i} x={x} y={y} width={7} height={11} rx={2} fill={['#F2C230', '#FF7A6E', '#6FDCE3'][i % 3]} transform={`rotate(${i * 37} ${x} ${y})`} />)}
        <Rect x={-300} y={352} width={210} height={200} fill="#087546" /><Rect x={90} y={360} width={210} height={200} fill="#087546" />
        <Rect x={-92} y={336} width={184} height={200} rx={6} fill="#0F9259" /><Rect x={-92} y={336} width={184} height={7} rx={3} fill="#F2C230" />
      </>
    );
    case 'etoiles': return (
      <>
        <Rect x={-600} y={-300} width={1200} height={420} fill="#141F3D" />
        {[[-82, 30, 2.4], [-58, 92, 1.6], [-70, 150, 2], [-34, 20, 1.6], [36, 14, 2], [84, 118, 2.4], [58, 150, 1.6], [88, 190, 1.8], [-88, 214, 1.8], [-130, 70, 2.4], [-170, 130, 1.8], [-210, 40, 2], [140, 60, 2], [180, 150, 2.4], [220, 90, 1.8]].map(([x, y, r]) => (
          <Path key={`${x}${y}`} d={`M${x} ${y - r * 2.4}L${x + r * 0.7} ${y - r * 0.7}L${x + r * 2.4} ${y}L${x + r * 0.7} ${y + r * 0.7}L${x} ${y + r * 2.4}L${x - r * 0.7} ${y + r * 0.7}L${x - r * 2.4} ${y}L${x - r * 0.7} ${y - r * 0.7}Z`} fill="#FFF3C4" />
        ))}
        <Path d="M74 34A24 24 0 1 0 84 74A19 19 0 1 1 74 34Z" fill="#FFF0C2" />
        <Path d="M-600 290L-300 210L-170 262L-60 214L40 268L150 206L300 260L600 200V500H-600Z" fill="#0F172E" />
        {floor('#0A1022')}
      </>
    );
    case 'olympe': return (
      <>
        {[-3, -2, -1, 0, 1, 2, 3].map((i) => <Path key={i} d={`M0 120L${i * 150 - 40} -300H${i * 150 + 40}Z`} fill="#FFFFFF" opacity={0.35} />)}
        <Circle cx={0} cy={66} r={62} fill="#FFF6D8" />
        {[-3, -2, -1, 0, 1, 2].map((i) => {
          const x = i * 144 + 72;
          return (
            <G key={i}>
              <Rect x={x - 15} y={40} width={30} height={284} fill="#FBF6EA" />
              <Rect x={x + 5} y={40} width={10} height={284} fill="#D9CDB2" />
              <Rect x={x - 8} y={40} width={3} height={284} fill="#D9CDB2" /><Rect x={x - 1} y={40} width={3} height={284} fill="#D9CDB2" />
              <Rect x={x - 22} y={26} width={44} height={14} rx={3} fill="#F2C230" /><Rect x={x - 22} y={318} width={44} height={12} rx={3} fill="#E6DAC0" />
            </G>
          );
        })}
        <Rect x={-600} y={328} width={1200} height={14} fill="#F4EBD6" />
        {floor('#D9CDB2', 340)}
      </>
    );
    case 'ville': return (
      <>
        <Rect x={-600} y={90} width={1200} height={120} fill="#4B2F73" /><Rect x={-600} y={170} width={1200} height={170} fill="#8A4483" />
        <Circle cx={-58} cy={52} r={34} fill="#FFF0C2" /><Circle cx={-68} cy={44} r={5} fill="#F0DCA0" /><Circle cx={-48} cy={62} r={7} fill="#F0DCA0" />
        {xs.map((i) => <Path key={i} d={`M${i * 96 - 48} 340V${190 - ((i + 3) % 3) * 26}H${i * 96 - 6}V${168 + ((i + 3) % 2) * 34}H${i * 96 + 48}V340Z`} fill="#3A2560" />)}
        {[-4, -3, -2, -1, 0, 1, 2, 3, 4].map((i) => {
          const [x, top] = [i * 78 - 34, 196 + ((i * i * 7) % 5) * 13];
          return (
            <G key={i}>
              <Rect x={x} y={top} width={64} height={160} fill="#1C1436" />
              {[0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((k) => ((r * 2 + k + i * i) % 3 ? <Rect key={`${r}${k}`} x={x + 9 + k * 17} y={top + 12 + r * 24} width={10} height={13} fill="#F6C65A" /> : null)))}
            </G>
          );
        })}
        <Rect x={-600} y={332} width={1200} height={10} fill="#5B4B86" />
        {floor('#2C2150', 340)}
      </>
    );
    case 'arene': return (
      <>
        <Circle cx={66} cy={44} r={24} fill="#FFF3C4" />
        <Rect x={-600} y={96} width={1200} height={250} fill="#C98F54" />
        <Rect x={-600} y={90} width={1200} height={10} fill="#E9B87C" />
        {[104, 186].flatMap((y) => [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((i) => (
          <G key={`${y}${i}`}><Path d={`M${i * 48 - 15} ${y + 66}V${y + 26}A15 15 0 0 1 ${i * 48 + 15} ${y + 26}V${y + 66}Z`} fill="#6B3F22" /><Path d={`M${i * 48 + 15} ${y + 66}V${y + 26}A15 15 0 0 0 ${i * 48 + 5} ${y + 12}V${y + 66}Z`} fill="#8A5630" /></G>
        )))}
        <Rect x={-600} y={176} width={1200} height={9} fill="#E9B87C" /><Rect x={-600} y={258} width={1200} height={74} fill="#A86E3B" /><Rect x={-600} y={256} width={1200} height={8} fill="#E9B87C" />
        {[-3, -2, -1, 1, 2, 3].map((i) => <Path key={i} d={`M${i * 74 - 12} 264H${i * 74 + 12}V304L${i * 74} 296L${i * 74 - 12} 304Z`} fill="#A32A2A" />)}
        {floor('#E8C48A', 330)}
        <Path d="M-600 338C-300 330 -120 344 40 337C200 331 380 342 600 335V350H-600Z" fill="#D9B074" />
      </>
    );
    case 'lune': return (
      <>
        {[[-80, 24, 1.8], [-40, 60, 1.2], [-88, 110, 1.4], [-60, 170, 1.8], [30, 10, 1.4], [84, 150, 1.6], [50, 200, 1.2], [90, 226, 1.6], [-90, 232, 1.2], [-140, 60, 1.8], [-190, 140, 1.4], [150, 40, 1.8], [200, 130, 1.4], [-230, 30, 1.6], [240, 60, 1.6]].map(([x, y, r]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={r} fill="#FFFFFF" />)}
        <Circle cx={60} cy={62} r={32} fill="#2F7FC4" />
        <Path d="M38 40C48 34 58 38 56 46C54 52 46 50 44 56C40 62 32 62 29 58C30 50 33 44 38 40ZM66 66C74 60 86 62 89 70C86 80 78 88 70 90C66 84 72 78 68 74C64 72 62 69 66 66Z" fill="#4FB06D" />
        <Path d="M74 33A32 32 0 0 1 50 92.4A36 36 0 0 0 74 33Z" fill="#000000" opacity={0.22} />
        <Path d="M-600 300C-380 262 -240 296 -110 276C20 258 120 292 260 270C380 254 500 280 600 268V700H-600Z" fill="#7E8794" />
        {floor('#A9B0BA', 326)}
        {[[-70, 344, 20], [74, 350, 24], [-150, 356, 26], [170, 340, 18], [14, 306, 14], [-56, 300, 9]].map(([x, y, r]) => <G key={x}><Ellipse cx={x} cy={y} rx={r} ry={r * 0.26} fill="#6B7380" /><Ellipse cx={x} cy={y + 1.6} rx={r * 0.86} ry={r * 0.17} fill="#8D95A1" /></G>)}
      </>
    );
    default: return floor(tone(bg, -0.08));
  }
}

// ---------------------------------------------------------------- Vues

export type Crop = 'corps' | 'visage' | 'haut' | 'bas' | 'pieds';
const BOX: Record<Crop, string> = {
  corps: '-94 -20 188 392', visage: '-39 -13 78 78', haut: '-76 54 152 139', bas: '-78 160 156 211', pieds: '-46 312 92 62',
};

/** Cape : le dos, puis le col posé sur les épaules. */
const Cape = ({ b, color, trim }: { b: Body; color: string; trim?: boolean }) => {
  const [w, h] = [b.jx + b.arm, b.hi];
  return (
    <>
      <Path d={`M${f(-w * 0.7)} 74H${f(w * 0.7)}C${f(w + 16)} 150 ${f(h + 30)} 240 ${f(h + 32)} 326C${f(h)} 338 ${f(-h)} 338 ${f(-h - 32)} 326C${f(-h - 30)} 240 ${f(-w - 16)} 150 ${f(-w * 0.7)} 74Z`} fill={color} {...ink()} />
      {trim ? <Path d={`M${f(h + 31)} 317C${f(h)} 329 ${f(-h)} 329 ${f(-h - 31)} 317L${f(-h - 32)} 326C${f(-h)} 338 ${f(h)} 338 ${f(h + 32)} 326Z`} fill={GOLD} {...ink(1.4)} /> : null}
      <Both><Shade d={`M${f(h + 8)} 332C${f(h + 8)} 290 ${f(h + 4)} 250 ${f(h)} 210L${f(h + 8)} 200C${f(h + 16)} 250 ${f(h + 18)} 290 ${f(h + 19)} 330Z`} o={0.3} /></Both>
    </>
  );
};
const CapeCollar = ({ b, color }: { b: Body; color: string }) => (
  <>
    <Both><Path d={`M${f(b.nk + 1)} 66C${f(b.nk + 6)} 72 ${f(b.jx * 0.8)} 73 ${f(b.jx - b.arm * 0.2)} 76C${f(b.jx * 0.7)} 84 ${f(b.nk)} 88 0 88V79C${f(b.nk * 0.6)} 78 ${f(b.nk)} 73 ${f(b.nk + 1)} 66Z`} fill={color} {...ink(1.6)} /></Both>
    <Circle cx={0} cy={84} r={4.6} fill={GOLD} {...ink(1.5)} />
  </>
);

/** Réserve d'oxygène, dans le dos. */
const Pack = ({ b }: { b: Body }) => {
  const w = b.jx + b.arm * 0.7;
  return (
    <>
      <Both><Rect x={w - 15} y={44} width={13} height={40} rx={6.5} fill="#E8823A" {...ink(1.6)} /><Rect x={w - 11} y={38} width={5} height={8} rx={1.6} fill={METAL} {...ink(1.2)} /></Both>
      <Rect x={-w} y={60} width={2 * w} height={104} rx={11} fill="#DDE2DE" {...ink()} />
      <Shade d={`M${f(w - 9)} 61H${f(w - 6)}C${f(w - 1)} 63 ${f(w - 0.8)} 67 ${f(w - 0.8)} 71V152C${f(w - 1)} 160 ${f(w - 4)} 163 ${f(w - 10)} 163.4Z`} />
    </>
  );
};

/** Ceinture des tenues de héros et de gladiateur, posée sur le haut. */
function Belt({ look, b }: { look: Look; b: Body }) {
  if (look.bottom !== 'heros' && look.bottom !== 'gladiateur') return null;
  const hero = look.bottom === 'heros';
  const s = cut(b.torso, 169, 178);
  return (
    <>
      <Path d={band(s, -1, 1, 4)} fill={hero ? GOLD : LEATHER} {...ink(1.6)} />
      <Shade d={flank(s, 4)} />
      <Circle cx={0} cy={173.5} r={7} fill={hero ? '#FFF3C4' : GOLD} {...ink(1.5)} />
      {hero ? <Path d="M1.6 168.6L-3.4 174.4H-0.6L-1.6 178.6L3.4 172.8H0.6Z" fill="#C23B33" /> : <Circle cx={0} cy={173.5} r={3} fill={BRONZE} {...ink(1)} />}
    </>
  );
}

/** Ailes dépliées derrière les épaules. */
const Wings = () => (
  <Both>
    <Path d="M6 104C22 70 52 40 88 30C93 42 92 53 87 62C92 68 91 78 84 85C87 93 84 101 76 106C77 115 72 122 63 125C62 134 55 140 45 141C34 146 18 142 6 134Z" fill="#FBFAF3" {...ink()} />
    <Path d="M87 62C74 66 60 74 50 86M84 85C72 86 60 92 50 102M76 106C66 106 56 110 48 118M63 125C55 124 48 126 42 131" stroke={INK} strokeWidth={1.5} strokeLinecap="round" fill="none" />
    <Path d="M10 100C28 70 54 48 84 38" stroke={GOLD} strokeWidth={3.4} strokeLinecap="round" fill="none" />
    <Shade d="M6 120C22 128 40 126 58 118C54 130 50 136 45 141C34 146 18 142 6 134Z" o={0.12} />
  </Both>
);

/** Dessin seul. `decor` ajoute le fond choisi ; le parent donne la couleur de repli et les coins. */
export const AvatarArt = memo(function AvatarArt({ look, crop = 'corps', decor, style }: {
  look: Look; crop?: Crop; decor?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const b = measure(look);
  const face = crop === 'visage';
  const head = face || crop === 'corps' || crop === 'haut';
  const feet = crop === 'pieds';
  const bare = BARE.includes(look.top);
  const tall = TALL.includes(look.shoes);
  const cape = look.extra === 'cape' ? '#A32A2A' : look.extra === 'heros' ? colorOf(look, 'shoesColor') : null;
  return (
    <Svg viewBox={BOX[crop]} width="100%" height="100%" style={style}>
      {decor ? <Decor id={look.decor} /> : null}
      {crop === 'corps' ? <Ellipse cx={0} cy={364} rx={b.hi + 26} ry={4.6} fill="#0A1F15" opacity={0.18} /> : null}
      {cape ? <Cape b={b} color={cape} trim={look.extra === 'heros'} /> : null}
      {look.extra === 'sac' ? <Pack b={b} /> : null}
      {look.extra === 'ailes' && !face ? <Wings /> : null}
      {look.top === 'capuche' && head ? <Path d={`M${f(-b.nk - 11)} 74C${f(-b.nk - 15)} 54 -12 46 0 46C12 46 ${f(b.nk + 15)} 54 ${f(b.nk + 11)} 74Z`} fill={tone(colorOf(look, 'topColor'), -0.35)} {...ink()} /> : null}
      {head ? <G transform={HEAD}><HairBack look={look} color={colorOf(look, 'hairColor')} /></G> : null}
      {face ? null : <Legs look={look} b={b} />}
      {face || crop === 'haut' || tall ? null : <Shoes look={look} b={b} />}
      {face ? null : <Bottom look={look} b={b} />}
      {face || crop === 'haut' || !tall ? null : <TallShoes look={look} b={b} />}
      {feet ? null : (
        <>
          {bare ? <Chest b={b} skin={colorOf(look, 'skin')} /> : null}
          {bare ? <Tank look={look} b={b} /> : <Shirt look={look} b={b} />}
          <Belt look={look} b={b} />
          <Neck look={look} b={b} />
          {face ? null : <Arms look={look} b={b} />}
          {face ? <Both><Shoulder b={b} color={colorOf(look, bare ? 'skin' : 'topColor')} loose={!bare} /></Both> : null}
          <Extras look={look} b={b} />
          {cape ? <CapeCollar b={b} color={cape} /> : null}
        </>
      )}
      {head ? <Head look={look} /> : null}
    </Svg>
  );
});

/** Tête de l'avatar dans une pastille ronde. */
export function AvatarFace({ look, size }: { look: Look; size: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: colorOf(look, 'decor') }}>
      <AvatarArt look={look} crop="visage" />
    </View>
  );
}

/** Avatar en pied devant son décor, sur toute la largeur. */
export function AvatarStage({ look, height, label, round = 14 }: { look: Look; height: number; label: string; round?: number }) {
  return (
    <View
      accessible accessibilityRole="image" accessibilityLabel={label}
      style={{ height, borderRadius: round, overflow: 'hidden', backgroundColor: colorOf(look, 'decor') }}>
      <AvatarArt look={look} decor />
    </View>
  );
}
