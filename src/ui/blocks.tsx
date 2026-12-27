import type { ReactNode } from 'react';
import { Pressable, Switch, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { tr } from '@/i18n';

import { Icon, type IconName } from './icons';
import { Card, ListRow, Row, Txt } from './kit';
import { useColors, type Colors } from './theme';

/** Pastille ronde avec une icône ou une initiale. */
export function Disc({ icon, text, size = 40, bg, fg }: { icon?: IconName; text?: string; size?: number; bg?: string; fg?: string }) {
  const c = useColors();
  const color = fg ?? c.accent;
  return (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center',
        backgroundColor: bg ?? c.sunken,
      }}>
      {icon ? <Icon name={icon} size={size * 0.52} color={color} /> : null}
      {text ? <Txt v="heading" style={{ color, fontSize: size * 0.46, lineHeight: size * 0.6 }}>{text}</Txt> : null}
    </View>
  );
}

/** Carte d'explication : une icône, un titre court, une ou deux phrases. */
export function Info({ icon, title, text, color, children }: {
  icon: IconName; title: string; text?: string; color?: keyof Colors; children?: ReactNode;
}) {
  const c = useColors();
  return (
    <Card style={{ gap: 8 }}>
      <Row>
        <Icon name={icon} size={22} color={c[color ?? 'accent']} />
        <Txt v="strong" style={{ flex: 1 }}>{title}</Txt>
      </Row>
      {text ? <Txt c="muted">{text}</Txt> : null}
      {children}
    </Card>
  );
}

/** Réglage à activer ou couper. */
export function Toggle({ icon, title, text, on, onChange }: { icon: IconName; title: string; text: string; on: boolean; onChange: (on: boolean) => void }) {
  const c = useColors();
  return (
    <ListRow
      title={title} subtitle={text} left={<Disc icon={icon} />}
      right={<Switch accessibilityLabel={title} value={on} onValueChange={onChange} trackColor={{ true: c.accent }} />}
    />
  );
}

/** Chiffre et légende, à poser côte à côte. `gloss` pour la carte brillante. */
export const Figure = ({ value, label, gloss }: { value: string; label: string; gloss?: boolean }) => (
  <View style={{ flex: 1 }}>
    <Txt v="title" c={gloss ? 'onGloss' : 'text'} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 24, lineHeight: 29 }}>{value}</Txt>
    <Txt v="small" c={gloss ? 'onGlossMuted' : 'muted'}>{label}</Txt>
  </View>
);

export type TimelineItem = {
  key: string; title: string; text?: string; state: 'done' | 'now' | 'next' | 'final'; onPress?: () => void; right?: ReactNode;
};

/** Étapes reliées entre elles, du départ à l'arrivée. */
export function Timeline({ items }: { items: TimelineItem[] }) {
  const c = useColors();
  return (
    <View>
      {items.map((x, i) => (
        <Pressable
          key={x.key} disabled={!x.onPress} onPress={x.onPress} accessible accessibilityRole={x.onPress ? 'button' : undefined}
          accessibilityLabel={`${x.title}. ${x.text ?? ''}${x.state === 'done' ? tr('. Étape passée') : ''}`}
          style={{ flexDirection: 'row', gap: 14 }}>
          <View style={{ alignItems: 'center', gap: 4, paddingBottom: 4 }}>
            <View
              style={{
                width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                backgroundColor: x.state === 'done' ? c.accent : x.state === 'final' ? c.goldFill : x.state === 'now' ? c.bg : c.line,
                borderWidth: x.state === 'now' ? 4 : 0, borderColor: c.accent,
              }}>
              {x.state === 'done' ? <Icon name="check" size={18} color={c.onAccent} /> : null}
              {x.state === 'final' ? <Icon name="flag" size={18} color={c.onGold} /> : null}
            </View>
            {i < items.length - 1 ? (
              <View style={{ width: 4, flex: 1, minHeight: 16, borderRadius: 2, backgroundColor: x.state === 'done' ? c.accent : c.line }} />
            ) : null}
          </View>
          <View style={{ flex: 1, paddingTop: 5, paddingBottom: 14 }}>
            <Txt v="strong">{x.title}</Txt>
            {x.text ? <Txt v="small" c="muted">{x.text}</Txt> : null}
          </View>
          {x.right}
        </Pressable>
      ))}
    </View>
  );
}

/** Courbe d'une seule mesure dans le temps. `dots` ajoute les relevés bruts, `target` une ligne en pointillés. */
export function Curve({ line, dots = [], target, label }: {
  line: { x: number; y: number }[]; dots?: { x: number; y: number }[]; target?: number; label: string;
}) {
  const c = useColors();
  const all = [...line, ...dots];
  if (all.length < 2) return null;
  const [W, H, P] = [320, 130, 8];
  const xs = all.map((p) => p.x);
  const ys = [...all.map((p) => p.y), ...(target === undefined ? [] : [target])];
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const X = (x: number) => P + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * P);
  const Y = (y: number) => (y1 === y0 ? H / 2 : H - P - ((y - y0) / (y1 - y0)) * (H - 2 * P));
  return (
    <View accessible accessibilityLabel={label}>
      <Svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', aspectRatio: W / H }}>
        <Line x1={0} x2={W} y1={H - 1} y2={H - 1} stroke={c.line} strokeWidth={2} />
        {target === undefined ? null : (
          <Line x1={0} x2={W} y1={Y(target)} y2={Y(target)} stroke={c.gold} strokeWidth={2} strokeDasharray="5 6" />
        )}
        {dots.map((p, i) => <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={3.5} fill={c.bar} />)}
        <Path
          d={line.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ')}
          stroke={c.accent} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none"
        />
      </Svg>
    </View>
  );
}

/** Choix unique posé sur une rangée de segments égaux. */
export function Choice<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: { value: T; label: string }[]; value: T | null; onChange: (v: T) => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      <Txt v="strong">{label}</Txt>
      <Row style={{ gap: 6 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Pressable
              key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={tr('{0} : {1}', label, o.label)}
              onPress={() => onChange(o.value)}
              style={{
                flex: 1, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
                backgroundColor: on ? c.accent : c.sunken,
              }}>
              <Txt v="label" style={{ color: on ? c.onAccent : c.text, textAlign: 'center' }}>{o.label}</Txt>
            </Pressable>
          );
        })}
      </Row>
    </View>
  );
}
