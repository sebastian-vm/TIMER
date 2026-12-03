import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Animated, Modal, Pressable, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { radius, spacing } from '@/theme/colors';
import { useApp } from '@/store/appStore';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost';

export function Button({
  label, onPress, variant = 'primary', icon, loading, disabled, style, testID, big,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: ReactNode;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  big?: boolean;
}) {
  const { c } = useTheme();
  const bg = variant === 'primary' ? c.accent : variant === 'danger' ? c.danger : 'transparent';
  const fg = variant === 'primary' ? c.onAccent : variant === 'danger' ? '#FFFFFF' : c.text;
  const border = variant === 'secondary' ? c.border : 'transparent';
  const off = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        big && styles.btnBig,
        { backgroundColor: bg, borderColor: border, opacity: off ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <Text style={[styles.btnText, big && styles.btnTextBig, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({ onPress, children, label, size = 48, color, testID, disabled }: {
  onPress: () => void;
  children: ReactNode;
  label: string;
  size?: number;
  color?: string;
  testID?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      style={({ pressed }) => [
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
        { backgroundColor: color ?? 'transparent', opacity: disabled ? 0.4 : pressed ? 0.6 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>{children}</View>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <Text style={[styles.section, { color: c.textMuted }]}>{children}</Text>;
}

export function FieldError({ message }: { message?: string }) {
  const { c } = useTheme();
  if (!message) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.error, { color: c.danger }]}>
      {message}
    </Text>
  );
}

export function Input({ label, error, ...props }: TextInputProps & { label: string; error?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.textMuted}
        {...props}
        style={[
          styles.input,
          { color: c.text, backgroundColor: c.surfaceAlt, borderColor: error ? c.danger : c.border },
          props.style,
        ]}
      />
      <FieldError message={error} />
    </View>
  );
}

export function SwitchRow({ label, hint, value, onChange, testID }: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  testID?: string;
}) {
  const { c } = useTheme();
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.label, { color: c.text }]}>{label}</Text>
        {hint ? <Text style={[styles.hint, { color: c.textMuted }]}>{hint}</Text> : null}
      </View>
      <Switch
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: c.accent, false: c.border }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}

export function Chip({ label, active, onPress, onRemove }: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  onRemove?: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={onRemove ? `Quitar ${label}` : label}
      onPress={onRemove ?? onPress}
      style={[
        styles.chip,
        { backgroundColor: active ? c.accent : c.surfaceAlt, borderColor: active ? c.accent : c.border },
      ]}
    >
      <Text style={{ color: active ? c.onAccent : c.text, fontWeight: '600' }}>
        {label}
        {onRemove ? '  ✕' : ''}
      </Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { c } = useTheme();
  return (
    <View style={[styles.segment, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, on && { backgroundColor: c.accent }]}
          >
            <Text style={{ color: on ? c.onAccent : c.text, fontWeight: '700' }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Diálogo de confirmación propio (coherente con el tema, sin alertas del sistema). */
export function ConfirmDialog({
  visible, title, message, confirmLabel = 'Confirmar', cancelLabel = 'Cancelar', danger, onConfirm, onCancel,
  extraAction,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  extraAction?: { label: string; onPress: () => void };
}) {
  const { c } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={onCancel} accessibilityLabel="Cerrar diálogo">
        <Pressable style={[styles.dialog, { backgroundColor: c.surface, borderColor: c.border }]} onPress={() => {}}>
          <Text accessibilityRole="header" style={[styles.dialogTitle, { color: c.text }]}>{title}</Text>
          <Text style={[styles.dialogMsg, { color: c.textMuted }]}>{message}</Text>
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            <Button label={confirmLabel} variant={danger ? 'danger' : 'primary'} onPress={onConfirm} testID="confirm-yes" />
            {extraAction ? <Button label={extraAction.label} variant="secondary" onPress={extraAction.onPress} /> : null}
            <Button label={cancelLabel} variant="ghost" onPress={onCancel} testID="confirm-no" />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function ToastHost() {
  const toast = useApp((s) => s.toast);
  const hide = useApp((s) => s.hideToast);
  const { c } = useTheme();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!toast) return;
    Animated.timing(anim, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 180, useNativeDriver: true }).start(() => hide());
    }, toast.kind === 'error' ? 4000 : 2500);
    return () => clearTimeout(t);
  }, [toast, anim, hide]);

  if (!toast) return null;
  const bg = toast.kind === 'error' ? c.danger : toast.kind === 'info' ? c.surfaceAlt : c.success;
  const fg = toast.kind === 'info' ? c.text : toast.kind === 'error' ? '#FFFFFF' : '#0B0F1A';
  return (
    <Animated.View
      pointerEvents="box-none"
      style={[styles.toastWrap, { opacity: anim, transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }] }]}
    >
      <Pressable onPress={hide} accessibilityLiveRegion="polite" accessibilityRole="alert" style={[styles.toast, { backgroundColor: bg }]}>
        <Text style={{ color: fg, fontWeight: '700', fontSize: 15 }}>{toast.message}</Text>
      </Pressable>
    </Animated.View>
  );
}

export function LoadingView({ label }: { label?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ padding: spacing.xl, alignItems: 'center', gap: spacing.sm }}>
      <ActivityIndicator size="large" color={c.accent} />
      {label ? <Text style={{ color: c.textMuted }}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: 52, borderRadius: radius.md, borderWidth: 2, paddingHorizontal: spacing.lg,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
  },
  btnBig: { minHeight: 60 },
  btnText: { fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
  btnTextBig: { fontSize: 19 },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md, gap: spacing.md },
  section: { fontSize: 13, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: spacing.sm },
  error: { fontSize: 13, fontWeight: '600' },
  label: { fontSize: 16, fontWeight: '700' },
  hint: { fontSize: 13, marginTop: 2 },
  input: { borderWidth: 2, borderRadius: radius.md, paddingHorizontal: spacing.md, minHeight: 50, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, borderWidth: 1 },
  segment: { flexDirection: 'row', borderRadius: radius.md, borderWidth: 1, padding: 4, gap: 4 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: radius.sm },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: spacing.lg },
  dialog: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.lg, maxWidth: 440, width: '100%', alignSelf: 'center' },
  dialogTitle: { fontSize: 20, fontWeight: '800' },
  dialogMsg: { fontSize: 16, marginTop: spacing.sm, lineHeight: 22 },
  toastWrap: { position: 'absolute', left: spacing.md, right: spacing.md, top: 56, alignItems: 'center' },
  toast: { paddingHorizontal: spacing.lg, paddingVertical: 14, borderRadius: radius.md, maxWidth: 480 },
});
