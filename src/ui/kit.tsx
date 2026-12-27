import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentRef, ReactNode, Ref } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tr } from '@/i18n';

import { Icon, type IconName } from './icons';
import { FONT, MAX_WIDTH, useColors, type Colors } from './theme';

type Variant = 'hero' | 'title' | 'heading' | 'body' | 'strong' | 'small' | 'label';
const VARIANTS: Record<Variant, TextStyle> = {
  // Chiffres à chasse fixe : les chronos ne sautent pas à chaque seconde.
  hero: { fontFamily: FONT.display, fontSize: 42, lineHeight: 46, fontVariant: ['tabular-nums'] },
  title: { fontFamily: FONT.display, fontSize: 28, lineHeight: 33, fontVariant: ['tabular-nums'] },
  heading: { fontFamily: FONT.heading, fontSize: 20, lineHeight: 25 },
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

/** Page défilante. `top` ajoute la marge de la barre d'état quand il n'y a pas d'en-tête. */
export function Page({ children, top, footer }: { children: ReactNode; top?: boolean; footer?: ReactNode }) {
  const c = useColors();
  const inset = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: c.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={top ? 0 : 90}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.page, { paddingTop: top ? inset.top + 16 : 16, paddingBottom: inset.bottom + 32 }]}>
        {children}
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[s.card, { backgroundColor: c.surface }, style]}>{children}</View>;
}

/** Fond émeraude brillant : dégradé et fin reflet en haut. Le parent doit masquer ce qui dépasse. */
function Gloss() {
  const c = useColors();
  return (
    <>
      <LinearGradient colors={[c.glossTop, c.glossBottom]} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, backgroundColor: c.glossLine }} />
    </>
  );
}

/** Carte mise en avant, une seule par écran. Ses textes utilisent `onGloss` et `onGlossMuted`. */
export const GlossCard = ({ children }: { children: ReactNode }) => (
  <View style={[s.card, { overflow: 'hidden' }]}>
    <Gloss />
    {children}
  </View>
);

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
  const fg = kind === 'primary' ? c.onGloss : kind === 'danger' ? c.danger : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === 'primary' ? { backgroundColor: c.glossBottom, overflow: 'hidden' as const } : { backgroundColor: c.surface, borderColor: c.line, borderWidth: 1 },
        { opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {kind === 'primary' ? <Gloss /> : null}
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
      style={[s.chip, { backgroundColor: on ? c.accent : c.surface, borderColor: on ? c.accent : c.line }]}>
      <Txt v="label" style={{ color: on ? c.onAccent : c.text }}>{label}</Txt>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options, value, onChange,
}: { options: { value: T; label: string; locked?: boolean }[]; value: T; onChange: (v: T) => void }) {
  const c = useColors();
  return (
    <View style={[s.segmented, { backgroundColor: c.line }]}>
      {options.map((o) => (
        <Pressable
          key={o.value} accessibilityRole="tab" accessibilityHint={o.locked ? tr('Réservé à Premium') : undefined} accessibilityState={{ selected: o.value === value }}
          onPress={() => onChange(o.value)}
          style={[s.segment, o.value === value && { backgroundColor: c.surface }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 }}>
            <Txt v="label" style={{ textAlign: 'center' }}>{o.label}</Txt>
            {o.locked ? <Icon name="lock" size={12} color={c.muted} /> : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

export function Field({ label, hint, style, ...rest }: TextInputProps & { label: string; hint?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Txt v="label">{label}</Txt>
      <TextInput
        accessibilityLabel={label} placeholderTextColor={c.muted} {...rest}
        style={[s.input, { backgroundColor: c.surface, borderColor: c.line, color: c.text }, style]}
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
      <View style={{ width: `${pct}%`, height: '100%', borderRadius: 4, backgroundColor: color ?? c.accent }} />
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
  return <ActivityIndicator style={{ padding: 32 }} color={c.muted} accessibilityLabel={tr('Chargement')} />;
};

export function ListRow({
  title, subtitle, onPress, right, left,
}: { title: string; subtitle?: string; onPress?: () => void; right?: ReactNode; left?: ReactNode }) {
  const c = useColors();
  return (
    <Pressable
      // Sans action propre, la ligne laisse le lecteur d'écran atteindre l'interrupteur ou le bouton de droite.
      accessible={!!onPress || !right}
      accessibilityRole={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => [s.listRow, { opacity: pressed ? 0.6 : 1 }]}>
      {left}
      <View style={{ flex: 1 }}>
        <Txt v="strong">{title}</Txt>
        {subtitle ? <Txt v="small" c="muted">{subtitle}</Txt> : null}
      </View>
      {right ?? (onPress ? <Icon name="next" size={20} color={c.muted} /> : null)}
    </Pressable>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: 16, gap: 16, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  card: { borderRadius: 14, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  button: {
    minHeight: 50, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 12,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, borderWidth: 1, justifyContent: 'center' },
  segmented: { flexDirection: 'row', borderRadius: 11, padding: 3 },
  segment: { flex: 1, minHeight: 38, borderRadius: 9, justifyContent: 'center', paddingHorizontal: 6 },
  input: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, fontFamily: FONT.regular },
  meter: { height: 8, borderRadius: 4, overflow: 'hidden' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
});
