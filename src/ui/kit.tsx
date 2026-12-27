import type { ReactNode } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from './icons';
import { FONT, MAX_WIDTH, useColors, type Colors } from './theme';

type Variant = 'hero' | 'title' | 'heading' | 'body' | 'strong' | 'small' | 'label';
const VARIANTS: Record<Variant, TextStyle> = {
  // Chiffres à chasse fixe : les chronos ne sautent pas à chaque seconde.
  hero: { fontFamily: FONT.display, fontSize: 60, lineHeight: 62, fontVariant: ['tabular-nums'] },
  title: { fontFamily: FONT.display, fontSize: 34, lineHeight: 38, fontVariant: ['tabular-nums'] },
  heading: { fontFamily: FONT.heading, fontSize: 18, lineHeight: 23 },
  body: { fontFamily: FONT.regular, fontSize: 16, lineHeight: 23 },
  strong: { fontFamily: FONT.strong, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: FONT.regular, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: FONT.strong, fontSize: 14, lineHeight: 19 },
};

export function Txt({
  v = 'body', c = 'text', style, ...rest
}: TextProps & { v?: Variant; c?: keyof Colors }) {
  const colors = useColors();
  const heading = v === 'hero' || v === 'title' || v === 'heading';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={heading ? 1.4 : 1.8}
      {...rest}
      style={[VARIANTS[v], { color: colors[c] }, style]}
    />
  );
}

/** Page défilante. `top` ajoute la marge de la barre d'état, sauf si `flush` laisse le premier bloc monter jusqu'au bord. */
export function Page({ children, top, flush, footer }: { children: ReactNode; top?: boolean; flush?: boolean; footer?: ReactNode }) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={top ? 0 : 90}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.page, { paddingTop: flush ? 0 : top ? inset.top + 16 : 16, paddingBottom: inset.bottom + 32 }]}>
        {children}
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

/** Section de page : un filet au-dessus, pas de boîte. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[s.card, { borderColor: c.line }, style]}>{children}</View>;
}

/** Aplat vert profond d'un bord à l'autre, un seul par écran. Ses textes utilisent `onGloss` et `onGlossMuted`. */
export function GlossCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[s.gloss, { backgroundColor: c.gloss }, style]}>{children}</View>;
}

export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[s.row, style]}>{children}</View>
);

export function Button({
  label, onPress, icon, kind = 'primary', disabled, busy, style,
}: {
  label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'plain' | 'danger';
  disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const fg = kind === 'primary' ? c.onAccent : kind === 'danger' ? c.danger : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === 'primary' ? { backgroundColor: c.accent } : kind === 'plain' ? { backgroundColor: c.sunken } : null,
        { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={20} color={fg} /> : null}
      <Txt v="strong" style={{ color: fg, textAlign: 'center', flexShrink: 1 }}>{label}</Txt>
    </Pressable>
  );
}

export function IconButton({
  icon, label, onPress, color, size = 22,
}: { icon: IconName; label: string; onPress: () => void; color?: string; size?: number }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [s.iconButton, { opacity: pressed ? 0.5 : 1 }]}>
      <Icon name={icon} size={size} color={color ?? c.muted} />
    </Pressable>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={[s.chip, { backgroundColor: on ? c.text : c.sunken }]}>
      <Txt v="label" style={{ color: on ? c.bg : c.text }}>{label}</Txt>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options, value, onChange,
}: { options: { value: T; label: string; locked?: boolean }[]; value: T; onChange: (v: T) => void }) {
  const c = useColors();
  return (
    <View style={[s.segmented, { borderColor: c.line }]}>
      {options.map((o) => (
        <Pressable
          key={o.value} accessibilityRole="tab" accessibilityHint={o.locked ? 'Réservé à Premium' : undefined} accessibilityState={{ selected: o.value === value }}
          onPress={() => onChange(o.value)}
          style={[s.segment, { borderColor: o.value === value ? c.accent : 'transparent' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <Txt v="label" c={o.value === value ? 'text' : 'muted'} style={{ textAlign: 'center' }}>{o.label}</Txt>
            {o.locked ? <Icon name="lock" size={12} color={c.muted} /> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Txt v="label">{label}</Txt>
      <TextInput
        accessibilityLabel={label} placeholderTextColor={c.muted} {...rest}
        style={[s.input, { backgroundColor: c.sunken, color: c.text }, style]}
      />
      {hint ? <Txt v="small" c="muted">{hint}</Txt> : null}
    </View>
  );
}

export function Meter({ ratio, color, label }: { ratio: number; color?: string; label: string }) {
  const c = useColors();
  const pct = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return (
    <View
      accessible accessibilityRole="progressbar" accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={[s.meter, { backgroundColor: c.line }]}>
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color ?? c.accent }} />
    </View>
  );
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'flex-start' }}>
      <Txt v="heading">{title}</Txt>
      <Txt c="muted">{text}</Txt>
      {action}
    </Card>
  );
}

export const Loading = () => {
  const c = useColors();
  return <ActivityIndicator style={{ padding: 32 }} color={c.muted} accessibilityLabel="Chargement" />;
};

export function ListRow({
  title, subtitle, onPress, right, left,
}: { title: string; subtitle?: string; onPress?: () => void; right?: ReactNode; left?: ReactNode }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => [s.listRow, { opacity: pressed ? 0.6 : 1 }]}>
      {left}
      <View style={{ flex: 1 }}>
        <Txt v="strong">{title}</Txt>
        {subtitle ? <Txt v="small" c="muted">{subtitle}</Txt> : null}
      </View>
      {right ?? (onPress ? <Icon name="next" size={16} color={c.muted} /> : null)}
    </Pressable>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: 16, gap: 24, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  card: { borderTopWidth: 1, paddingTop: 16, gap: 14 },
  gloss: { marginHorizontal: -16, padding: 16, paddingVertical: 20, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: {
    minHeight: 50, borderRadius: 6, paddingHorizontal: 18, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 38, paddingHorizontal: 13, borderRadius: 6, justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderBottomWidth: 1 },
  segment: { flex: 1, minHeight: 44, borderBottomWidth: 2, marginBottom: -1, justifyContent: 'center', paddingHorizontal: 6 },
  input: { minHeight: 48, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, fontFamily: FONT.regular },
  meter: { height: 4, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
});
