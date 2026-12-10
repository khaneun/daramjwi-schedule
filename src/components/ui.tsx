import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

export const C = {
  bg: '#F6F7FB',
  card: '#FFFFFF',
  text: '#1F2430',
  sub: '#6B7280',
  line: '#E5E7EB',
  primary: '#3B6FE0',
  mom: '#E0567A',
  dad: '#2F8F6B',
  danger: '#D93C3C',
  warnBg: '#FFF4E5',
  warn: '#B45309',
};

export function Button({
  title,
  onPress,
  kind = 'primary',
  color,
  loading,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'outline' | 'danger' | 'ghost';
  color?: string;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const base = color ?? (kind === 'danger' ? C.danger : C.primary);
  const filled = kind === 'primary' || kind === 'danger';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.btn,
        filled ? { backgroundColor: base } : { borderColor: kind === 'ghost' ? 'transparent' : base, borderWidth: 1.5 },
        (pressed || disabled) && { opacity: 0.6 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={filled ? '#fff' : base} />
      ) : (
        <Text style={[styles.btnText, { color: filled ? '#fff' : base }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput placeholderTextColor="#A0A6B1" {...props} style={[styles.input, props.multiline && { minHeight: 70 }, props.style]} />
    </View>
  );
}

export function Card({ children, style, onPress }: { children: React.ReactNode; style?: ViewStyle; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }, style]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  color = C.primary,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  color?: string;
}) {
  return (
    <View style={styles.seg}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={[styles.segItem, on && { backgroundColor: color }]}>
            <Text style={[styles.segText, on && { color: '#fff' }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ChipPicker({
  options,
  value,
  onChange,
  color = C.primary,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
  color?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: -4, marginBottom: 12 }}>
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            onPress={() => onChange(on ? '' : o)}
            style={[styles.chip, { borderColor: color }, on && { backgroundColor: color }]}
          >
            <Text style={[styles.chipText, { color: on ? '#fff' : color }]}>{o}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return <Text style={styles.empty}>{text}</Text>;
}

export function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '22' }]}>
      <Text style={[styles.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  btn: { paddingVertical: 13, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '700' },
  label: { fontSize: 14, color: C.sub, marginBottom: 6, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: C.text,
    backgroundColor: '#fff',
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  seg: { flexDirection: 'row', backgroundColor: '#E9ECF3', borderRadius: 12, padding: 4 },
  segItem: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  segText: { fontSize: 14, fontWeight: '700', color: C.sub },
  empty: { textAlign: 'center', color: C.sub, fontSize: 15, marginTop: 40, lineHeight: 22 },
  chip: { borderWidth: 1.5, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 14, fontWeight: '700' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 18, fontWeight: '700', color: C.text },
  sub: { fontSize: 14, color: C.sub, marginTop: 4, lineHeight: 20 },
});
