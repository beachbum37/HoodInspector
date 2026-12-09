import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle } from 'react-native';

import { formatDate, fromISODate, toISODate } from '@/lib/dates';
import { colors, fonts, radius, space } from '@/lib/theme';

export function Logo({ size = 44 }: { size?: number }) {
  // An odometer gauge built from views: lime rounded tile, dark dial ring, needle and hub.
  const ring = size * 0.62;
  const needle = ring * 0.42;
  return (
    <View style={{ width: size, height: size, backgroundColor: colors.primary, borderRadius: size * 0.24, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Hood Inspector logo">
      <View style={{ width: ring, height: ring, borderRadius: ring / 2, borderWidth: Math.max(2, size * 0.07), borderColor: colors.bg, borderBottomColor: 'transparent', transform: [{ rotate: '0deg' }] }} />
      <View style={{ position: 'absolute', width: Math.max(2, size * 0.06), height: needle, backgroundColor: colors.bg, borderRadius: size, top: size / 2 - needle, left: size / 2 - Math.max(2, size * 0.06) / 2, transform: [{ translateY: needle / 2 }, { rotate: '40deg' }, { translateY: -needle / 2 }] }} />
      <View style={{ position: 'absolute', width: size * 0.14, height: size * 0.14, borderRadius: size, backgroundColor: colors.bg, top: size / 2 - size * 0.07, left: size / 2 - size * 0.07 }} />
    </View>
  );
}

export function Title({ children, size = 30 }: { children: ReactNode; size?: number }) {
  return <Text style={{ fontFamily: fonts.serif, fontSize: size, fontWeight: '700', color: colors.primary, letterSpacing: 0.5 }}>{children}</Text>;
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

export function Body({ children, muted, style }: { children: ReactNode; muted?: boolean; style?: object }) {
  return <Text style={[{ color: muted ? colors.inkMuted : colors.ink, fontSize: 15, lineHeight: 21 }, style]}>{children}</Text>;
}

type BtnProps = { title: string; onPress: () => void; variant?: 'primary' | 'secondary' | 'danger' | 'ghost'; disabled?: boolean; style?: ViewStyle };
export function Button({ title, onPress, variant = 'primary', disabled, style }: BtnProps) {
  const bg = { primary: colors.primary, secondary: colors.surface, danger: colors.surface, ghost: 'transparent' }[variant];
  const fg = { primary: colors.onPrimary, secondary: colors.primaryText, danger: colors.alert, ghost: colors.primaryText }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, variant !== 'primary' && variant !== 'ghost' && s.btnOutline, variant === 'danger' && { borderColor: colors.alert }, style]}
    >
      <Text style={[s.btnText, { color: fg }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, style, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ marginBottom: space(3), flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={colors.inkMuted} keyboardAppearance="dark" style={[s.input, style]} {...props} />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: space(3) }}>{children}</View>;
}

export function DateField({ label, value, onChange, hint }: { label: string; value?: string; onChange: (iso: string) => void; hint?: string }) {
  const [iosOpen, setIosOpen] = useState(false);
  const current = value ? fromISODate(value) : new Date();
  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: current, mode: 'date', onValueChange: (_e, d) => d && onChange(toISODate(d)) });
    } else {
      setIosOpen((o) => !o);
    }
  };
  return (
    <View style={{ marginBottom: space(3), flex: 1 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable accessibilityRole="button" onPress={open} style={s.input}>
        <Text style={{ color: value ? colors.ink : colors.inkMuted, fontSize: 16 }}>{value ? formatDate(value) : 'Select date'}</Text>
      </Pressable>
      {iosOpen && Platform.OS === 'ios' ? (
        <DateTimePicker value={current} mode="date" display="inline" accentColor={colors.primary} onValueChange={(_e, d) => { if (d) onChange(toISODate(d)); setIosOpen(false); }} />
      ) : null}
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

/** A small circled "i" that toggles extra detail. */
export function InfoButton({ open, onPress, label }: { open: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded: open }} hitSlop={8} onPress={onPress} style={[s.info, open && { borderColor: colors.primary }]}>
      <Text style={{ color: open ? colors.primaryText : colors.inkMuted, fontSize: 13, fontWeight: '700', fontStyle: 'italic', fontFamily: fonts.serif }}>i</Text>
    </Pressable>
  );
}

/** The detail an InfoButton reveals. */
export function InfoBox({ children }: { children: ReactNode }) {
  return <View style={s.infoBox}>{children}</View>;
}

/** Chips to pick one option. An option with `info` gets an ⓘ button that shows it below the chips. */
export function Segmented<T extends string>({ label, options, value, onChange }: { label: string; options: { value: T; label: string; info?: string }[]; value?: T; onChange: (v: T) => void }) {
  const [shown, setShown] = useState<T | undefined>();
  const open = options.find((o) => o.value === shown && o.info);
  return (
    <View style={{ marginBottom: space(3) }}>
      <Text style={s.label}>{label}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space(2) }}>
        {options.map((o) => {
          const on = o.value === value;
          const showing = shown === o.value;
          return (
            <View key={o.value} style={{ flexDirection: 'row', alignItems: 'center', gap: space(1) }}>
              <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[s.chip, on && s.chipOn]}>
                <Text style={{ color: on ? colors.onPrimary : colors.ink, fontSize: 14 }}>{o.label}</Text>
              </Pressable>
              {o.info ? <InfoButton open={showing} label={`What ${o.label} means`} onPress={() => setShown(showing ? undefined : o.value)} /> : null}
            </View>
          );
        })}
      </View>
      {open ? (
        <View style={s.infoBox}>
          <Text style={{ color: colors.ink, fontSize: 13, lineHeight: 19 }}><Text style={{ fontWeight: '700' }}>{open.label}: </Text>{open.info}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** A labeled choice that opens an inline list of options. */
export function SelectField({ label, options, value, onChange, hint, placeholder = 'Choose' }: { label: string; options: string[]; value?: string; onChange: (v: string) => void; hint?: string; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginBottom: space(3) }}>
      <Text style={s.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((o) => !o)} style={[s.input, { flexDirection: 'row', alignItems: 'center', gap: space(2) }]}>
        <Text style={{ flex: 1, color: value ? colors.ink : colors.inkMuted, fontSize: 16 }}>{value || placeholder}</Text>
        <Text style={{ color: colors.inkMuted, fontSize: 14 }}>{open ? '▲' : '▼'}</Text>
      </Pressable>
      {open ? (
        <View style={s.options}>
          {options.map((o) => {
            const on = o === value;
            return (
              <Pressable key={o} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => { onChange(o); setOpen(false); }} style={[s.option, on && { backgroundColor: colors.bgDeep }]}>
                <Text style={{ color: on ? colors.primaryText : colors.ink, fontSize: 15, fontWeight: on ? '700' : '400' }}>{o}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export type Tone ='ok' | 'warn' | 'alert' | 'info' | 'muted';
export function Badge({ text, tone }: { text: string; tone: Tone }) {
  const map = { ok: [colors.okSoft, colors.ok], warn: [colors.warnSoft, colors.warn], alert: [colors.alertSoft, colors.alert], info: [colors.infoSoft, colors.info], muted: [colors.bgDeep, colors.inkMuted] } as const;
  return (
    <View style={{ backgroundColor: map[tone][0], borderRadius: 999, paddingHorizontal: space(3), paddingVertical: space(1) }}>
      <Text style={{ color: map[tone][1], fontWeight: '600', fontSize: 13 }}>{text}</Text>
    </View>
  );
}

export function ProgressBar({ pct }: { pct: number }) {
  return (
    <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.bgDeep, overflow: 'hidden' }} accessibilityLabel={`${pct} percent complete`}>
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: pct >= 100 ? colors.ok : colors.primary }} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: space(4), marginBottom: space(4) },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: space(3) },
  sectionTitle: { fontFamily: fonts.serif, fontSize: 19, fontWeight: '700', color: colors.ink },
  btn: { borderRadius: radius.md, paddingVertical: space(3.5), paddingHorizontal: space(4), alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  btnOutline: { borderWidth: 1.5, borderColor: colors.primary },
  btnText: { fontSize: 16, fontWeight: '700' },
  label: { color: colors.inkMuted, fontSize: 13, fontWeight: '600', marginBottom: space(1), textTransform: 'uppercase', letterSpacing: 0.6 },
  input: { backgroundColor: colors.input, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, paddingHorizontal: space(3), paddingVertical: space(3), fontSize: 16, color: colors.ink, minHeight: 46, justifyContent: 'center' },
  hint: { color: colors.inkMuted, fontSize: 12, marginTop: space(1) },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: space(3.5), paddingVertical: space(2) },
  options: { marginTop: space(1), borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, overflow: 'hidden' },
  option: { paddingHorizontal: space(3), paddingVertical: space(3), borderBottomWidth: 1, borderBottomColor: colors.border },
  info: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  infoBox: { marginTop: space(2), gap: space(2), backgroundColor: colors.bgDeep, borderRadius: radius.sm, padding: space(3) },
  chipOn:{ backgroundColor: colors.primary, borderColor: colors.primary },
});
