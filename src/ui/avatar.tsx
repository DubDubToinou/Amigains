import { memo, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { itemOf, colorOf } from '@/lib/avatar';
import type { Look } from '@/data/avatar';

/**
 * L'avatar est dessiné en vectoriel, le milieu du corps à x = 0, les pieds vers y = 360.
 * Bras, jambes et buste sont des « tubes » : une suite de points avec leur demi-largeur. Un vêtement est le même tube, un peu plus
 * large et coupé où il faut : il va donc à toutes les carrures sans dessin à part.
 */
type Station = [x: number, y: number, half: number];

const f = (n: number) => n.toFixed(1);
const toPath = (pts: number[][]) => `M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;

/** Éclaircit (`by` positif) ou fonce une couleur. */
export function tone(hex: string, by: number) {
  const to = by > 0 ? 255 : 0;
  const k = Math.abs(by);
  return `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - k) + to * k).toString(16).padStart(2, '0')).join('')}`;
}
const isDark = (hex: string) => [1, 3, 5].reduce((n, i) => n + parseInt(hex.slice(i, i + 2), 16), 0) < 210;
/** Détail visible sur n'importe quelle couleur de tissu. */
const line = (hex: string) => tone(hex, isDark(hex) ? 0.28 : -0.22);

/** Points intermédiaires d'une courbe qui passe par toutes les stations. */
function smooth(s: Station[]): Station[] {
  const at = (i: number) => s[Math.min(s.length - 1, Math.max(0, i))];
  const out: Station[] = [];
  for (let i = 0; i < s.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      out.push([0, 1, 2].map((j) =>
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
    return [0, 1, 2].map((j) => s[i][j] + (s[i + 1][j] - s[i][j]) * t) as Station;
  };
  return [mid(from), ...s.filter((p) => p[1] > from && p[1] < to), mid(to)].filter((p) => p !== null);
}

/** Contour du tube, de `a` à `b` fois sa demi-largeur (-1 à 1 pour le tube entier). `grow` l'élargit. */
function band(s: Station[], a = -1, b = 1, grow = 0) {
  const side = (k: number) => s.map(([x, y, w], i) => {
    const [p, n] = [s[Math.max(0, i - 1)], s[Math.min(s.length - 1, i + 1)]];
    const len = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1;
    return [x + ((n[1] - p[1]) / len) * (w + grow) * k, y - ((n[0] - p[0]) / len) * (w + grow) * k];
  });
  return toPath([...side(b), ...side(a).reverse()]);
}

type Build = { sh: number; ch: number; wa: number; hi: number; arm: number; fore: number; th: number; calf: number; nk: number; def: number };
const BUILDS: Record<string, Build> = {
  mince: { sh: 38, ch: 28, wa: 23, hi: 26, arm: 7.2, fore: 6, th: 11, calf: 8, nk: 9, def: 0 },
  naturel: { sh: 43, ch: 32, wa: 27, hi: 29, arm: 9, fore: 7.2, th: 13, calf: 9.5, nk: 10.5, def: 0 },
  fit: { sh: 48, ch: 36, wa: 27, hi: 30, arm: 10.8, fore: 8.4, th: 14.5, calf: 10.8, nk: 11.5, def: 0.6 },
  muscle: { sh: 56, ch: 42, wa: 30, hi: 32, arm: 13.6, fore: 10, th: 16.5, calf: 12.4, nk: 14, def: 1 },
  massif: { sh: 65, ch: 50, wa: 38, hi: 37, arm: 17.2, fore: 12.4, th: 19, calf: 14, nk: 17, def: 1 },
  rond: { sh: 50, ch: 42, wa: 46, hi: 43, arm: 12, fore: 9.4, th: 19, calf: 12.6, nk: 13, def: 0 },
};

function measure(look: Look) {
  const b = BUILDS[look.build] ?? BUILDS.naturel;
  const p = look.shape === 'hanches'
    ? { ...b, sh: b.sh * 0.88, ch: b.ch * 0.9, wa: b.wa * 0.87, hi: b.hi * 1.1, arm: b.arm * 0.86, fore: b.fore * 0.88, th: b.th * 1.08, nk: b.nk * 0.82 }
    : b;
  const { sh, ch, wa, hi, arm, fore, th, calf, nk } = p;
  const x = sh - arm;
  // Épaule arrondie : son sommet reste à la même hauteur pour toutes les carrures.
  const r = arm * 1.08;
  const top = 119 + r;
  const dome = [8, 24, 40, 56, 72].map((deg): Station => {
    const a = (deg * Math.PI) / 180;
    return [x, top - r * Math.cos(a), r * Math.sin(a)];
  });
  const belly = look.build === 'rond' ? 196 : 184;
  return {
    p,
    torso: smooth([[0, 109, nk], [0, 113.5, nk + 3], [0, 118.5, (nk + x) / 2 + 3], [0, 122, x + arm * 0.3], [0, 132, x + arm * 0.35], [0, 150, ch], [0, belly, wa], [0, 212, hi], [0, 226, Math.max(hi, 2 * th + 1)], [0, 234, 2 * th + 1]]),
    arm: [...dome, ...smooth([[x, top, r], [x + 1.6, 150, arm], [x + 4, 167, arm * 0.8], [x + 6, 180, fore * 1.08], [x + 8, 196, fore * 0.94], [x + 9.5, 214, fore * 0.66]])],
    leg: smooth([[th + 1, 224, th], [th + 1.5, 246, th], [th + 2, 270, th * 0.82], [th + 2.5, 284, calf * 0.95], [th + 3, 302, calf], [th + 3.5, 326, calf * 0.68], [th + 3.5, 350, calf * 0.6]]),
  };
}
type Body = ReturnType<typeof measure>;

/** Un membre et son reflet de l'autre côté. */
const Both = ({ children }: { children: ReactNode }) => (
  <>
    <G transform="scale(-1 1)">{children}</G>
    <G>{children}</G>
  </>
);

/** Tube plein avec une ombre douce sur un bord. */
const Tube = ({ s, color, grow = 0 }: { s: Station[]; color: string; grow?: number }) => (
  <>
    <Path d={band(s, -1, 1, grow)} fill={color} />
    <Path d={band(s, 0.42, 1, grow)} fill={tone(color, isDark(color) ? -0.3 : -0.12)} />
  </>
);

// ---------------------------------------------------------------- Bas du corps

function Legs({ look, b }: { look: Look; b: Body }) {
  const skin = colorOf(look, 'skin');
  return (
    <Both>
      <Tube s={b.leg} color={skin} />
      {b.p.def ? <Path d={band(cut(b.leg, 292, 318), 0.1, 0.24)} fill={tone(skin, -0.2)} opacity={0.6} /> : null}
    </Both>
  );
}

function Bottom({ look, b }: { look: Look; b: Body }) {
  const color = colorOf(look, 'bottomColor');
  const kind = look.bottom;
  const [to, grow] = { short: [268, 3], boxe: [276, 5], legging: [341, 0.6] }[kind] ?? [342, 3.4];
  const cloth = cut(b.leg, 225, to);
  const hips = cut(b.torso, 214, 233);
  const detail = line(color);
  return (
    <>
      <Both>
        <Tube s={cloth} color={color} grow={grow} />
        {kind === 'boxe' || kind === 'bandes' ? <Path d={band(cloth, 0.62, 0.94, grow)} fill={detail} /> : null}
        {kind === 'boxe' ? <Path d={band(cut(cloth, to - 6, to), -1, 1, grow)} fill={detail} /> : null}
        {kind === 'jogging' || kind === 'bandes' ? <Path d={band(cut(cloth, to - 7, to), -1, 1, grow + 0.3)} fill={detail} /> : null}
        {kind === 'camouflage' ? [[-0.4, 240], [0.4, 256], [-0.3, 278], [0.35, 296], [-0.35, 316], [0.2, 330]].map(([k, y], i) => {
          const at = cut(cloth, y, y + 1)[0];
          return <Ellipse key={y} cx={at[0] + k * at[2]} cy={y} rx={at[2] * 0.42} ry={5.5} fill={i % 2 ? detail : tone(color, -0.3)} />;
        }) : null}
        {kind === 'camouflage' ? <Path d={band(cut(cloth, 270, 290), 0.2, 1.05, grow)} fill={tone(color, -0.18)} /> : null}
      </Both>
      <Path d={band(hips, -1, 1, grow)} fill={color} />
      {kind === 'camouflage' ? <Ellipse cx={-10} cy={226} rx={11} ry={5} fill={detail} /> : null}
    </>
  );
}

function Shoes({ look, b }: { look: Look; b: Body }) {
  const gold = look.shoes === 'dorees';
  const color = gold ? '#F2C230' : colorOf(look, 'shoesColor');
  const x = b.leg[b.leg.length - 1][0];
  const w = b.p.calf * 0.6 + 4.5;
  const high = look.shoes === 'montantes' ? 333 : 345;
  const sole = gold ? '#FFF3C4' : isDark(color) ? '#F3F5F2' : tone(color, -0.35);
  return (
    <Both>
      {look.shoes === 'montantes' ? null : <Path d={band(cut(b.leg, 338, 349), -1, 1, 0.8)} fill="#F3F5F2" />}
      <Path d={`M${f(x - w)} ${high}L${f(x + w)} ${high}C${f(x + w + 1)} 352 ${f(x + w + 9)} 352 ${f(x + w + 9)} 361L${f(x - w - 2)} 361C${f(x - w - 2)} 354 ${f(x - w)} 352 ${f(x - w)} ${high}Z`} fill={color} />
      <Path d={`M${f(x + 1)} ${high + 6}L${f(x + w + 1)} ${high + 5}M${f(x + 2)} ${high + 9.5}L${f(x + w + 3)} ${high + 8.5}`} stroke={line(color)} strokeWidth={1.6} strokeLinecap="round" />
      <Rect x={x - w - 2.6} y={359} width={2 * w + 12.4} height={look.shoes === 'haltero' ? 6 : 4.5} rx={2.2} fill={sole} />
      {look.shoes === 'haltero' ? (
        <>
          <Path d={`M${f(x - w - 2)} 358h${f(w + 2)}v6h${f(-w - 2)}Z`} fill="#A8703E" />
          <Path d={`M${f(x - w * 0.4)} 353L${f(x + w + 4)} 351.5`} stroke={line(color)} strokeWidth={4} />
        </>
      ) : null}
    </Both>
  );
}

// ---------------------------------------------------------------- Haut du corps

/** Reliefs du torse, sur la peau ou sous un tissu près du corps. */
function Muscles({ b, color, opacity }: { b: Body; color: string; opacity: number }) {
  if (!b.p.def) return null;
  const w = b.p.ch * 0.72;
  return (
    <G opacity={opacity * b.p.def}>
      <Path
        d={`M0 132V151M${f(-w)} 146C${f(-w * 0.8)} 157 ${f(-w * 0.2)} 157 0 151C${f(w * 0.2)} 157 ${f(w * 0.8)} 157 ${f(w)} 146M0 160V200M-11 170H11M-10.5 182H10.5M-9.5 194H9.5`}
        stroke={color} strokeWidth={2} strokeLinecap="round" fill="none"
      />
    </G>
  );
}

/** Échancrure du col : la peau du cou descend dans le vêtement. */
const Neckline = ({ b, skin, depth, wide = 0, rim }: { b: Body; skin: string; depth: number; wide?: number; rim: string }) => {
  const n = b.p.nk + 2.5 + wide;
  const d = `M${f(-n)} 113C${f(-n * 0.8)} ${f(114 + depth * 1.3)} ${f(n * 0.8)} ${f(114 + depth * 1.3)} ${f(n)} 113`;
  return (
    <>
      <Path d={`${d}L${f(b.p.nk)} 104H${f(-b.p.nk)}Z`} fill={skin} />
      <Path d={d} stroke={rim} strokeWidth={2.6} fill="none" strokeLinecap="round" />
    </>
  );
};

function Arms({ look, b }: { look: Look; b: Body }) {
  const skin = colorOf(look, 'skin');
  const color = colorOf(look, 'topColor');
  const end = b.arm[b.arm.length - 1];
  const r = b.p.fore * 0.75 + 1.6;
  const [to, grow] = {
    tshirt: [156, 2.6], raye: [156, 2.6], manches: [211, 1.8], compression: [211, 0.5], capuche: [213, 4], veste: [213, 3.4], kimono: [198, 6],
  }[look.top] ?? [0, 0];
  const sleeve = to ? cut(b.arm, 119, to) : [];
  const detail = line(color);
  return (
    <Both>
      <Ellipse cx={end[0] - r * 0.8} cy={219} rx={r * 0.42} ry={r * 0.95} fill={tone(skin, -0.12)} transform={`rotate(24 ${f(end[0] - r * 0.8)} 219)`} />
      <Tube s={b.arm} color={skin} />
      <Ellipse cx={end[0] + 0.4} cy={221} rx={r} ry={r * 1.25} fill={skin} />
      {b.p.def && to < 160 ? (
        <Path d={band(cut(b.arm, 143, 164), -0.5, -0.34)} fill={tone(skin, -0.22)} opacity={0.75 * b.p.def} />
      ) : null}
      {look.extra === 'gants' ? (
        <>
          <Ellipse cx={end[0] + 0.4} cy={218.5} rx={r + 1} ry={r * 1.05} fill="#26302C" />
          <Path d={band(cut(b.arm, 207, 213.9), -1, 1, 1.4)} fill="#F2C230" />
        </>
      ) : null}
      {sleeve.length ? (
        <>
          <Tube s={sleeve} color={color} grow={grow} />
          {look.top === 'raye' ? [128, 140, 152].map((y) => <Path key={y} d={band(cut(b.arm, y, y + 5), -1, 1, grow)} fill={detail} />) : null}
          {look.top === 'veste' ? <Path d={band(sleeve, 0.3, 0.62, grow)} fill={detail} /> : null}
          {look.top === 'compression' ? <Path d={band(sleeve, -0.95, -0.75, grow)} fill={detail} /> : null}
          <Path d={band(cut(b.arm, to - (to > 200 ? 6 : 3), to), -1, 1, grow + 0.2)} fill={detail} opacity={0.8} />
          {/* Sépare la manche du buste. */}
          <Path d={band(cut(sleeve, 136, Math.min(to, 200)), -1.02, -0.9, grow)} fill={tone(color, -0.35)} opacity={0.45} />
        </>
      ) : (
        <Path d={band(cut(b.arm, 138, 176), -1.02, -0.9)} fill={tone(skin, -0.35)} opacity={0.4} />
      )}
    </Both>
  );
}

const BARE = ['debardeur', 'bicolore', 'marin', 'basket', 'stringer'];

function Top({ look, b }: { look: Look; b: Body }) {
  const skin = colorOf(look, 'skin');
  const color = colorOf(look, 'topColor');
  const detail = line(color);
  const kind = look.top;
  const { nk, sh, wa } = b.p;
  const loose = { capuche: 4, veste: 3.4, kimono: 4, compression: 0.6 }[kind] ?? (BARE.includes(kind) ? 1.4 : 2.4);
  const hem = { capuche: 217, veste: 217, kimono: 238, compression: 214 }[kind] ?? 218;
  const s = cut(b.torso, 113, Math.min(hem, 233));
  const tank = ['debardeur', 'bicolore', 'marin', 'basket'].includes(kind);
  const bare = tank || kind === 'stringer';
  const trim = isDark(color) ? '#F3F5F2' : detail;
  return (
    <>
      {bare ? <Muscles b={b} color={tone(skin, -0.35)} opacity={0.7} /> : null}
      {bare ? (
        <>
          {/* Bretelles, puis le corps du vêtement sous les bras. */}
          <Both>
            <Path
              d={`M${f(nk + (kind === 'stringer' ? 4 : 3))} 114L${f(nk + (kind === 'stringer' ? 8 : 13))} 116C${f(sh * 0.56)} 132 ${f(sh * 0.62)} 146 ${f(b.p.ch + 1)} ${kind === 'stringer' ? 166 : 154}L0 176V${kind === 'stringer' ? 154 : 138}C${f(nk * 0.9)} ${kind === 'stringer' ? 152 : 137} ${f(nk + 1)} 128 ${f(nk + (kind === 'stringer' ? 4 : 3))} 114Z`}
              fill={color}
            />
          </Both>
          <Path d={band(cut(s, kind === 'stringer' ? 166 : 154, hem), -1, 1, loose)} fill={color} />
        </>
      ) : (
        <Tube s={s} color={color} grow={loose} />
      )}
      {kind === 'marin' ? [158, 170, 182, 194, 206].map((y) => <Path key={y} d={band(cut(s, y, y + 6), -1, 1, loose)} fill={trim} />) : null}
      {kind === 'bicolore' ? <Both><Path d={band(cut(s, 154, hem), 0.7, 1, loose)} fill={trim} /></Both> : null}
      {kind === 'basket' ? (
        <>
          <Path d="M-11 158H11L0 194" stroke={trim} strokeWidth={6.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <Path d={band(cut(s, hem - 6, hem), -1, 1, loose)} fill={trim} />
        </>
      ) : null}
      {tank && kind !== 'debardeur' ? (
        <Both>
          <Path
            d={`M0 138C${f(nk * 0.9)} 137 ${f(nk + 1)} 128 ${f(nk + 3)} 114M${f(nk + 13)} 116C${f(sh * 0.56)} 132 ${f(sh * 0.62)} 146 ${f(b.p.ch + 1)} 154`}
            stroke={trim} strokeWidth={3} fill="none" strokeLinecap="round"
          />
        </Both>
      ) : null}
      {kind === 'raye' ? [128, 140, 152, 164, 176, 188, 200].map((y) => <Path key={y} d={band(cut(s, y, y + 5), -1, 1, loose)} fill={detail} />) : null}
      {kind === 'compression' ? <Both><Path d={band(cut(s, 146, hem), 0.72, 0.84, loose)} fill={detail} /></Both> : null}
      {kind === 'compression' || kind === 'tshirt' || kind === 'manches' ? <Muscles b={b} color={detail} opacity={kind === 'compression' ? 0.9 : 0.4} /> : null}
      {kind === 'kimono' ? (
        <>
          <Path d={`M${f(-nk - 1)} 112L${f(wa * 0.28)} 190M${f(nk + 1)} 112L${f(-wa * 0.28)} 190`} stroke={tone(color, isDark(color) ? 0.3 : -0.14)} strokeWidth={8} />
          <Path d={`M${f(-nk + 1)} 108H${f(nk - 1)}L0 152Z`} fill={skin} />
          <Path d={band(cut(b.torso, 188, 200), -1, 1, loose + 0.8)} fill="#1D1B1A" />
          <Path d="M-3 194L-13 222L-7 224L1 198L9 223L15 220L5 194Z" fill="#1D1B1A" />
        </>
      ) : null}
      {kind === 'veste' ? (
        <>
          <Path d={`M0 118V${hem}`} stroke={detail} strokeWidth={2.4} />
          <Path d={`M${f(-nk - 5)} 118L${f(-nk - 2)} 104L0 119L${f(nk + 2)} 104L${f(nk + 5)} 118L0 134Z`} fill={detail} />
          <Path d={`M${f(-nk + 1)} 104H${f(nk - 1)}L0 122Z`} fill={skin} />
        </>
      ) : null}
      {kind === 'capuche' ? (
        <>
          <Path d={`M${f(-wa * 0.66)} 208L${f(-wa * 0.45)} 186H${f(wa * 0.45)}L${f(wa * 0.66)} 208Z`} fill={tone(color, isDark(color) ? 0.12 : -0.1)} />
          <Path d={`M${f(-nk - 11)} 116C${f(-nk - 6)} 134 -6 138 0 138C6 138 ${f(nk + 6)} 134 ${f(nk + 11)} 116L${f(nk + 2)} 104H${f(-nk - 2)}Z`} fill={tone(color, isDark(color) ? 0.12 : -0.14)} />
          <Path d="M-7 134L-8 156M7 134L8 153" stroke={isDark(color) ? '#F3F5F2' : detail} strokeWidth={2} strokeLinecap="round" />
        </>
      ) : null}
      {kind === 'capuche' || kind === 'veste' ? <Path d={band(cut(b.torso, hem - 6, hem), -1, 1, loose)} fill={detail} /> : null}
      <Path d={`M${f(-nk)} 92H${f(nk)}V114C${f(nk * 0.6)} 121 ${f(-nk * 0.6)} 121 ${f(-nk)} 114Z`} fill={skin} />
      {kind === 'tshirt' || kind === 'raye' || kind === 'manches' ? <Neckline b={b} skin={skin} depth={6} rim={detail} /> : null}
      {kind === 'compression' ? <Neckline b={b} skin={skin} depth={2} wide={-2} rim={detail} /> : null}
      <Path d={`M${f(-nk)} 97H${f(nk)}V105C${f(nk * 0.5)} 113 ${f(-nk * 0.5)} 113 ${f(-nk)} 105Z`} fill={tone(skin, -0.2)} />
      {look.extra === 'ceinture' ? (
        <>
          <Path d={band(cut(b.torso, 184, 204), -1, 1, loose + 1.6)} fill="#8A5630" />
          <Path d={band(cut(b.torso, 187, 189), -1, 1, loose + 1.6)} fill="#C08A55" />
          <Path d={band(cut(b.torso, 199, 201), -1, 1, loose + 1.6)} fill="#C08A55" />
          <Rect x={-9} y={185.5} width={18} height={17} rx={3} fill="none" stroke="#F2C230" strokeWidth={3} />
        </>
      ) : null}
      {look.extra === 'medaille' ? (
        <>
          <Path d={`M${f(-nk - 3)} 114L0 158L${f(nk + 3)} 114`} stroke="#C23B33" strokeWidth={5} fill="none" strokeLinejoin="round" />
          <Circle cx={0} cy={164} r={10} fill="#D39E12" />
          <Circle cx={0} cy={163} r={9} fill="#F2C230" />
          <Path d="M0 157L1.8 161.2L6.2 161.5L2.8 164.4L3.9 168.7L0 166.3L-3.9 168.7L-2.8 164.4L-6.2 161.5L-1.8 161.2Z" fill="#FFF3C4" />
        </>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------- Tête

const FACE = 'M-29 64C-29 45 -18 35 0 35C18 35 29 45 29 64C29 83 23 95 13 102C6 107 -6 107 -13 102C-23 95 -29 83 -29 64Z';
/** Calotte de cheveux : dessus de la tête, puis ligne d'implantation donnée par `line`. */
const cap = (top: number, hairline: string, side = 66) =>
  `M-31.5 ${side}C-34 ${top + 13} -21 ${top} 0 ${top}C21 ${top} 34 ${top + 13} 31.5 ${side}${hairline}Z`;
const BACK_LINE = 'L27.5 66C28 53 17 46.5 0 46.5C-17 46.5 -28 53 -27.5 66';
const HATS = ['casquette', 'bonnet'];

function HairBack({ look, color }: { look: Look; color: string }) {
  if (look.head === 'hijab') return null;
  const dark = tone(color, -0.22);
  const hat = HATS.includes(look.head);
  switch (look.hair) {
    case 'long': return <Path d="M-32 60C-36 84 -38 112 -34 142C-24 150 -14 146 -10 138H10C14 146 24 150 34 142C38 112 36 84 32 60Z" fill={dark} />;
    case 'carre': return <Path d="M-32 58C-38 78 -39 94 -35 107C-26 112 -18 108 -14 103H14C18 108 26 112 35 107C39 94 38 78 32 58Z" fill={dark} />;
    case 'queue': return <Path d="M10 34C34 22 50 36 50 60C50 84 42 104 36 124C32 112 36 96 34 80C33 62 26 48 10 46Z" fill={dark} />;
    case 'chignon': return hat ? null : <><Circle cx={0} cy={23} r={13.5} fill={color} /><Path d="M-10 21C-4 14 6 14 11 22M-9 28C-3 22 5 22 10 28" stroke={dark} strokeWidth={1.8} fill="none" strokeLinecap="round" /></>;
    case 'afro': return hat
      ? <><Circle cx={-31} cy={72} r={14} fill={dark} /><Circle cx={31} cy={72} r={14} fill={dark} /></>
      : <><Circle cx={0} cy={50} r={46} fill={dark} />{[[-38, 34], [-22, 14], [0, 7], [22, 14], [38, 34], [44, 56], [-44, 56], [-38, 76], [38, 76]].map(([x, y]) => <Circle key={`${x}${y}`} cx={x} cy={y} r={11} fill={dark} />)}</>;
    case 'dreads': return <>{[-36, -30, -23, 23, 30, 36].map((x, i) => <Rect key={x} x={x - 4.2} y={48} width={8.4} height={[70, 82, 74, 78, 84, 68][i]} rx={4.2} fill={i % 2 ? color : dark} />)}</>;
    default: return null;
  }
}

function HairFront({ look, color, skin }: { look: Look; color: string; skin: string }) {
  if (look.head === 'hijab' || look.hair === 'chauve') return null;
  const dark = tone(color, -0.24);
  const light = tone(color, isDark(color) ? 0.16 : 0.22);
  const strand = (d: string) => <Path d={d} stroke={light} strokeWidth={2} fill="none" strokeLinecap="round" opacity={0.7} />;
  const fade = <Path d={cap(33.5, 'L28.5 76C29 60 24 50 0 49C-24 50 -29 60 -28.5 76', 76)} fill={tone(skin, -0.05)} />;
  const shaved = <Path d={cap(33.5, 'L28 72C28 57 21 50 0 49C-21 50 -28 57 -28 72', 72)} fill={color} opacity={0.62} />;
  // Sous une casquette ou un bonnet, seuls les côtés dépassent.
  if (HATS.includes(look.head))
    return look.hair === 'rase' || look.hair === 'crete' || look.hair === 'degrade' ? shaved : <Path d={cap(34, 'L26.5 74C27 58 20 50 0 49C-20 50 -27 58 -26.5 74', 76)} fill={color} />;
  switch (look.hair) {
    case 'rase': return shaved;
    case 'court': return <><Path d={cap(26, 'L28 68C28 60 26 55 22 51C14 54 6 50 2 52C-6 49 -12 54 -20 51C-26 55 -28 60 -28 68', 69)} fill={color} />{strand('M-14 35C-6 30 6 30 14 34')}</>;
    case 'meche': return <><Path d="M-31.5 70C-35 44 -24 27 -2 25C22 22 36 38 31.5 70L28 68C28 58 25 52 20 46C6 56 -12 56 -24 50C-27 55 -28 61 -28 68Z" fill={color} /><Path d="M20 46C6 56 -12 56 -24 50C-12 51 4 47 16 34C20 37 21 42 20 46Z" fill={dark} />{strand('M-18 38C-8 32 4 31 14 30')}</>;
    case 'boucle': return <>{[[-27, 62, 8], [-30, 50, 9], [-24, 38, 10], [-12, 31, 11], [2, 28, 11.5], [15, 32, 11], [26, 40, 10], [30, 52, 9], [27, 63, 8], [-14, 45, 9], [0, 43, 9.5], [14, 45, 9]].map(([x, y, r], i) => <Circle key={i} cx={x} cy={y} r={r} fill={i % 3 === 1 ? tone(color, -0.1) : color} />)}{strand('M-16 32C-13 27 -8 28 -8 32M6 28C8 23 14 25 13 30M-28 46C-28 41 -23 41 -22 45')}</>;
    case 'carre': return <><Path d="M-35 104C-40 60 -34 26 0 26C34 26 40 60 35 104C30 102 27 88 27.5 60C16 54 -16 54 -27.5 60C-27 88 -30 102 -35 104Z" fill={color} />{strand('M-20 38C-10 31 10 31 20 38M-33 66C-34 78 -34 86 -33 94')}</>;
    case 'long': return <><Path d="M-36 112C-41 62 -36 26 0 26C36 26 41 62 36 112C31 108 27 92 28 70C24 62 10 54 0 40C-10 54 -24 62 -28 70C-27 92 -31 108 -36 112Z" fill={color} />{strand('M-3 32C-16 36 -28 48 -31 70M3 32C16 36 28 48 31 70')}</>;
    case 'queue': return <><Path d={cap(29, BACK_LINE)} fill={color} />{strand('M-22 48C-14 38 0 34 14 34M-10 44C-2 38 8 36 18 38')}<Rect x={20} y={28} width={9} height={13} rx={4} fill="#F2C230" transform="rotate(28 24 34)" /></>;
    case 'chignon': return <><Path d={cap(30, BACK_LINE)} fill={color} />{strand('M-20 46C-16 40 -8 35 -4 34M20 46C16 40 8 35 4 34')}</>;
    case 'degrade': return <>{fade}<Path d={cap(33.5, 'L28 72C28 57 21 50 0 49C-21 50 -28 57 -28 72', 72)} fill={color} opacity={0.4} /><Path d="M-28 50C-31 34 -28 19 -18 18H18C28 19 31 34 28 50C18 47 -18 47 -28 50Z" fill={color} />{strand('M-19 25H12')}</>;
    case 'afro': return <><Path d={cap(24, 'L28 68C27 56 20 50 0 50C-20 50 -27 56 -28 68', 70)} fill={color} />{[[-24, 34], [-10, 26], [8, 25], [24, 34]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={11} fill={color} />)}{strand('M-22 24C-14 14 -4 11 6 12')}</>;
    case 'tresses': return <><Path d={cap(31, BACK_LINE)} fill={color} />{[-18, -9, 0, 9, 18].map((x) => <Path key={x} d={`M${x} ${47 + Math.abs(x) * 0.12}Q${x * 0.9} 40 ${x * 0.55} 32`} stroke={dark} strokeWidth={2.2} fill="none" />)}
      <Both>{[0, 1, 2, 3, 4, 5, 6].map((i) => <Ellipse key={i} cx={33 + i * 0.6} cy={74 + i * 10} rx={6.4 - i * 0.3} ry={6.6} fill={i % 2 ? dark : color} />)}<Rect x={33} y={138} width={8} height={5} rx={2} fill="#F2C230" /></Both></>;
    case 'dreads': return <><Path d={cap(28, BACK_LINE)} fill={color} />{[-24, -14, -4, 6, 16, 25].map((x, i) => <Path key={x} d={`M${x * 0.4} 30Q${x} 34 ${x * 1.12} ${48 + Math.abs(x) * 0.5}`} stroke={i % 2 ? dark : light} strokeWidth={i % 2 ? 6 : 2} fill="none" strokeLinecap="round" />)}</>;
    case 'crete': return <>{fade}<Path d={cap(33.5, 'L28 72C28 57 21 50 0 49C-21 50 -28 57 -28 72', 72)} fill={color} opacity={0.3} /><Path d="M-10 52C-14 40 -17 28 -13 16L-7 23L-5 8L1 19L6 6L8 20L15 14C17 28 13 42 10 52C4 48 -4 48 -10 52Z" fill={color} />{strand('M-6 28L-5 42M1 25V41M8 27L6 42')}</>;
    default: return null;
  }
}

function Beard({ look, color, skin }: { look: Look; color: string; skin: string }) {
  const full = 'M-29 68C-29 84 -23 96 -13 103C-6 108 6 108 13 103C23 96 29 84 29 68C27 76 22 79 15 79C10 77 5 78.5 0 80C-5 78.5 -10 77 -15 79C-22 79 -27 76 -29 68Z';
  const mouth = <Ellipse cx={0} cy={89} rx={9.5} ry={5} fill={skin} />;
  const stache = 'M0 80C-5 77.5 -12 79 -14.5 85.5C-9 86.5 -4 85.5 0 83.5C4 85.5 9 86.5 14.5 85.5C12 79 5 77.5 0 80Z';
  const dark = tone(color, -0.24);
  switch (look.beard) {
    case 'naissante': return <G opacity={0.32}><Path d={full} fill={color} /></G>;
    case 'courte': return <><Path d={full} fill={color} />{mouth}</>;
    case 'moustache': return <Path d={stache} fill={color} />;
    case 'bouc': return <><Path d={stache} fill={color} /><Path d="M-14.5 85C-15 98 -9 109 0 110C9 109 15 98 14.5 85L10.5 86C10 94 6 95 0 95C-6 95 -10 94 -10.5 86Z" fill={color} /></>;
    case 'guidon': return <Path d="M0 80C-6 77 -13 80 -16 84C-19 87 -23 85 -22 80C-26 84 -23 91 -17 90C-10 89 -4 87 0 84C4 87 10 89 17 90C23 91 26 84 22 80C23 85 19 87 16 84C13 80 6 77 0 80Z" fill={color} />;
    case 'longue': case 'viking': return (
      <>
        <Path d="M-29 68C-31 92 -26 122 0 136C26 122 31 92 29 68C27 76 22 79 15 79C10 77 5 78.5 0 80C-5 78.5 -10 77 -15 79C-22 79 -27 76 -29 68Z" fill={color} />
        <Path d="M-15 102C-13 112 -8 120 -4 125M15 102C13 112 8 120 4 125M0 104V126" stroke={dark} strokeWidth={2} fill="none" strokeLinecap="round" />
        {mouth}
        {look.beard === 'viking' ? <>{[0, 1, 2, 3].map((i) => <Ellipse key={i} cx={0} cy={130 + i * 9} rx={7 - i * 0.7} ry={6} fill={i % 2 ? color : dark} />)}<Rect x={-6} y={122} width={12} height={5} rx={2} fill="#F2C230" /><Rect x={-4} y={160} width={8} height={5} rx={2} fill="#F2C230" /></> : null}
      </>
    );
    default: return null;
  }
}

function Features({ look, skin, brow }: { look: Look; skin: string; brow: string }) {
  const iris = colorOf(look, 'eyes');
  const ink = '#2A1A14';
  const mood = look.mood;
  const lip = tone(skin, isDark(tone(skin, -0.2)) ? 0.22 : -0.36);
  const y = mood === 'determine' ? 57 : 55;
  return (
    <>
      <Both>
        <Ellipse cx={18.5} cy={80} rx={5} ry={3.4} fill="#E0614B" opacity={0.16} />
        <Ellipse cx={12} cy={69} rx={5.6} ry={mood === 'determine' ? 4.3 : 5.2} fill="#FFFFFF" />
        <Path d={mood === 'determine' ? `M6 ${y + 2}L19 ${y - 2}` : `M6 ${y + 1.5}C9 ${y - 2} 15 ${y - 2.5} 19 ${y + 1.5}`} stroke={brow} strokeWidth={3.2} strokeLinecap="round" fill="none" />
        <Path d={`M6 68C8 ${mood === 'determine' ? 63.6 : 62.4} 16 ${mood === 'determine' ? 63.6 : 62.4} 18.4 67.6`} stroke={ink} strokeWidth={2} fill="none" strokeLinecap="round" />
      </Both>
      {[-12, 12].map((x) => <G key={x}><Circle cx={x} cy={69.2} r={3.9} fill={iris} /><Circle cx={x} cy={69.2} r={2.1} fill={ink} /><Circle cx={x + 1.4} cy={67.6} r={1.2} fill="#FFFFFF" /></G>)}
      <Path d="M-1 70C-2 75 -3.5 77.5 -1 78.6C0.6 79.2 2.2 78.8 3.2 78" stroke={tone(skin, -0.3)} strokeWidth={2} fill="none" strokeLinecap="round" />
      {mood === 'rire' ? (
        <><Path d="M-9 86C-4 87.4 4 87.4 9 86C8 94 3.6 96.5 0 96.5C-3.6 96.5 -8 94 -9 86Z" fill="#6B2420" /><Path d="M-8.4 86.2C-4 87.4 4 87.4 8.4 86.2L7.7 89.2C3 90.2 -3 90.2 -7.7 89.2Z" fill="#FFFFFF" /></>
      ) : (
        <Path d={mood === 'sourire' ? 'M-8 87.5C-4 92.5 4 92.5 8 87.5' : mood === 'calme' ? 'M-6 89.5C-2 91 2 91 6 89.5' : 'M-7 90.5C-2 88.8 3 88.8 7 89.5'} stroke={lip} strokeWidth={2.6} fill="none" strokeLinecap="round" />
      )}
    </>
  );
}

function Glasses({ kind }: { kind: string }) {
  if (kind === 'aucune') return null;
  if (kind === 'sport') return <><Path d="M-30 62C-18 58 18 58 30 62L28 72C20 80 8 78 3 72H-3C-8 78 -20 80 -28 72Z" fill="#E8823A" /><Path d="M-27 64C-16 61 -8 61 -3 62L-10 74C-18 77 -24 75 -26 70Z" fill="#FFFFFF" opacity={0.3} /><Path d="M-30 62C-18 58 18 58 30 62" stroke="#26302C" strokeWidth={3} fill="none" /></>;
  const sun = kind === 'soleil';
  const ink = '#26302C';
  return (
    <>
      <Both>
        {kind === 'rondes' ? <Circle cx={12.2} cy={69} r={9.4} fill="#FFFFFF" fillOpacity={0.14} stroke="#B98A1E" strokeWidth={2.2} />
          : <Path d="M3 62.5H22.5C23.5 70 21 78 13 78C5.5 78 3 72 3 62.5Z" fill={sun ? ink : '#FFFFFF'} fillOpacity={sun ? 1 : 0.14} stroke={ink} strokeWidth={2.4} strokeLinejoin="round" />}
        <Path d="M22 66L30 64" stroke={kind === 'rondes' ? '#B98A1E' : ink} strokeWidth={2.2} />
      </Both>
      <Path d="M-3.4 66C-1.5 64.4 1.5 64.4 3.4 66" stroke={kind === 'rondes' ? '#B98A1E' : ink} strokeWidth={2.4} fill="none" />
      {sun ? <Path d="M-19 65L-13 74M8 65L14 74" stroke="#FFFFFF" strokeWidth={2.4} opacity={0.35} strokeLinecap="round" /> : null}
    </>
  );
}

function Headwear({ look }: { look: Look }) {
  const color = colorOf(look, 'headColor');
  const detail = line(color);
  // Une coiffure haute porte la couronne ou le casque plus haut.
  const lift = { afro: -17, degrade: -9, boucle: -5, chignon: 0, crete: -3 }[look.hair] ?? 0;
  switch (look.head) {
    case 'bandeau': return <><Path d="M-31.5 57C-22 47 22 47 31.5 57L31 48C22 38 -22 38 -31 48Z" fill={color} /><Path d="M-31.4 53C-22 43.5 22 43.5 31.4 53" stroke={isDark(color) ? '#F3F5F2' : detail} strokeWidth={2} fill="none" /></>;
    case 'casquette': return <><Path d="M-32.5 55C-34 34 -20 23 0 23C20 23 34 34 32.5 55C20 49 -20 49 -32.5 55Z" fill={color} /><Path d="M0 23V49M-17 27C-20 34 -21 42 -20 50M17 27C20 34 21 42 20 50" stroke={detail} strokeWidth={1.6} fill="none" /><Circle cx={0} cy={23} r={2.6} fill={detail} /><Path d="M-33 55C-20 47 20 47 33 55C36 60 32 62 28 60.5C12 55 -12 55 -28 60.5C-32 62 -36 60 -33 55Z" fill={detail} /></>;
    case 'bonnet': return <><Circle cx={0} cy={16} r={8} fill="#F3F5F2" /><Path d="M-32 52C-35 32 -20 20 0 20C20 20 35 32 32 52Z" fill={color} /><Path d="M-14 24L-17 46M0 21V46M14 24L17 46" stroke={detail} strokeWidth={2} opacity={0.7} /><Rect x={-34} y={44} width={68} height={13} rx={6} fill={detail} /></>;
    case 'casque': return <><Path d={`M-34 68C-38 ${20 + lift} 38 ${20 + lift} 34 68`} stroke="#26302C" strokeWidth={6} fill="none" /><Both><Rect x={28} y={58} width={11} height={24} rx={5.5} fill="#26302C" /><Rect x={36} y={62} width={5} height={16} rx={2.5} fill="#2BD98A" /></Both></>;
    case 'couronne': return <G transform={`translate(0 ${lift + 2})`}><Path d="M-23 34L-26 10L-13 21L0 4L13 21L26 10L23 34C12 30 -12 30 -23 34Z" fill="#F2C230" /><Path d="M-23 34C-12 30 12 30 23 34L22.4 28C12 24.5 -12 24.5 -22.4 28Z" fill="#D39E12" />{[[-26, 10], [0, 4], [26, 10]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={3.2} fill="#FFF3C4" />)}<Circle cx={0} cy={22} r={3.4} fill="#0C7F4D" /></G>;
    case 'hijab': return (
      <>
        <Path d="M0 25C26 25 38 44 36 70C35 88 36 104 44 120C24 134 -24 134 -44 120C-36 104 -35 88 -36 70C-38 44 -26 25 0 25ZM0 43C-16 43 -26 51 -26 66C-26 84 -19 95 -11 100C-5 104 5 104 11 100C19 95 26 84 26 66C26 51 16 43 0 43Z" fill={color} fillRule="evenodd" />
        <Path d="M0 43C-16 43 -26 51 -26 66C-26 84 -19 95 -11 100C-5 104 5 104 11 100C19 95 26 84 26 66C26 51 16 43 0 43Z" stroke={detail} strokeWidth={2.4} fill="none" />
        <Path d="M-30 100C-14 116 14 118 34 106M-22 118C-6 124 10 124 24 119" stroke={detail} strokeWidth={2} fill="none" strokeLinecap="round" />
      </>
    );
    default: return null;
  }
}

function Head({ look }: { look: Look }) {
  const skin = colorOf(look, 'skin');
  const hair = colorOf(look, 'hairColor');
  const brow = look.hairColor === 'platine' || look.hairColor === 'gris' ? tone(hair, -0.35) : isDark(skin) ? '#1B1210' : tone(hair, -0.2);
  return (
    <>
      <Both>
        <Ellipse cx={29.5} cy={71} rx={5.4} ry={8} fill={skin} />
        <Path d="M29.5 67C32.5 68 32.5 73 30 75" stroke={tone(skin, -0.24)} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      </Both>
      <Path d={FACE} fill={skin} />
      <Path d="M29 64C29 83 23 95 13 102C6 107 -6 107 -13 102C2 103 20 92 22 64C22 52 18 42 10 36.5C22 40 29 50 29 64Z" fill={tone(skin, -0.12)} opacity={0.5} />
      <Beard look={look} color={hair} skin={skin} />
      <Features look={look} skin={skin} brow={brow} />
      <HairFront look={look} color={hair} skin={skin} />
      <Glasses kind={look.glasses} />
      <Headwear look={look} />
    </>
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
    default: return floor(tone(bg, -0.08));
  }
}

// ---------------------------------------------------------------- Vues

export type Crop = 'corps' | 'visage' | 'haut' | 'bas' | 'pieds';
const BOX: Record<Crop, string> = {
  corps: '-95 -8 190 384', visage: '-57 1 114 114', haut: '-82 92 164 150', bas: '-62 200 124 168', pieds: '-46 312 92 62',
};

/** Dessin seul. `decor` ajoute le fond choisi ; le parent donne la couleur de repli et les coins. */
export const AvatarArt = memo(function AvatarArt({ look, crop = 'corps', decor, style }: {
  look: Look; crop?: Crop; decor?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const b = measure(look);
  const hair = colorOf(look, 'hairColor');
  const top = colorOf(look, 'topColor');
  const head = crop === 'visage' || crop === 'corps' || crop === 'haut';
  const { sh, hi } = b.p;
  return (
    <Svg viewBox={BOX[crop]} width="100%" height="100%" style={style}>
      {decor ? <Decor id={look.decor} /> : null}
      {crop === 'corps' ? <Ellipse cx={0} cy={363} rx={b.p.th * 2 + 26} ry={6} fill="#0A1F15" opacity={0.18} /> : null}
      {look.extra === 'cape' ? (
        <>
          <Path d={`M${f(-sh * 0.7)} 118H${f(sh * 0.7)}C${f(sh + 14)} 190 ${f(hi + 30)} 260 ${f(hi + 32)} 332C${f(hi)} 342 ${f(-hi)} 342 ${f(-hi - 32)} 332C${f(-hi - 30)} 260 ${f(-sh - 14)} 190 ${f(-sh * 0.7)} 118Z`} fill="#A32A2A" />
          <Path d={`M${f(-hi - 14)} 336C${f(-hi - 12)} 290 ${f(-hi - 6)} 260 ${f(-hi)} 230M${f(hi + 14)} 336C${f(hi + 12)} 290 ${f(hi + 6)} 260 ${f(hi)} 230`} stroke="#7A1C1E" strokeWidth={4} fill="none" />
        </>
      ) : null}
      {look.top === 'capuche' && head ? <Path d={`M-34 116C-40 92 -30 78 0 78C30 78 40 92 34 116Z`} fill={tone(top, -0.3)} /> : null}
      {head ? <HairBack look={look} color={hair} /> : null}
      {crop === 'visage' ? null : <Legs look={look} b={b} />}
      {crop === 'pieds' ? null : <Tube s={b.torso} color={colorOf(look, 'skin')} />}
      {crop === 'visage' || crop === 'haut' ? null : <Shoes look={look} b={b} />}
      {crop === 'visage' ? null : <Bottom look={look} b={b} />}
      {crop === 'pieds' ? null : <Top look={look} b={b} />}
      {crop === 'pieds' ? null : <Arms look={look} b={b} />}
      {look.extra === 'cape' && head ? <Both><Path d={`M${f(b.p.nk + 1)} 113L${f(sh * 0.72)} 118L${f(sh * 0.6)} 128L0 128V122Z`} fill="#A32A2A" /><Circle cx={0} cy={125} r={5} fill="#F2C230" /></Both> : null}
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
