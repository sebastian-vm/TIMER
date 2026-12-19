import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ChevronUp, Minus, Plus, X } from 'lucide-react-native';
import { LIMITS } from '@/domain/validation';
import { useTheme } from '@/theme/useTheme';
import { radius, spacing } from '@/theme/colors';
import { formatClock } from '@/domain/format';
import { FieldError } from './ui';

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

/** Botón − / + que repite mientras se mantiene presionado. */
function StepButton({ kind, onStep, label, disabled }: { kind: 'minus' | 'plus'; onStep: () => void; label: string; disabled: boolean }) {
  const { c } = useTheme();
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopRepeat = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(() => stopRepeat, []);
  const Icon = kind === 'minus' ? Minus : Plus;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onStep}
      onLongPress={() => {
        stopRepeat();
        timer.current = setInterval(onStep, 90);
      }}
      onPressOut={stopRepeat}
      delayLongPress={350}
      hitSlop={6}
      style={({ pressed }) => [
        styles.step,
        { backgroundColor: c.surfaceAlt, borderColor: c.border, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 },
      ]}
    >
      <Icon color={c.text} size={22} strokeWidth={2.5} />
    </Pressable>
  );
}

export function NumberField({ label, value, onChange, min, max, error, testID, suffix }: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  error?: string;
  testID?: string;
  suffix?: string;
}) {
  const { c } = useTheme();
  const [text, setText] = useState(String(value));
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(String(value));
  }
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);

  const commit = (t: string) => {
    const n = parseInt(t.replace(/[^0-9]/g, ''), 10);
    if (Number.isNaN(n)) {
      setText(String(value));
      return;
    }
    const v = clamp(n, min, max);
    setText(String(v));
    onChange(v);
  };
  const step = (d: number) => {
    latest.current = clamp(latest.current + d, min, max);
    onChange(latest.current);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: c.text }]} numberOfLines={2}>{label}</Text>
        <View style={styles.controls}>
          <StepButton kind="minus" label={`Restar ${label}`} disabled={value <= min} onStep={() => step(-1)} />
          <View style={[styles.valueBox, { borderColor: error ? c.danger : c.border, backgroundColor: c.surface }]}>
            <TextInput
              testID={testID}
              accessibilityLabel={label}
              keyboardType="number-pad"
              value={text}
              onChangeText={setText}
              onEndEditing={(e) => commit(e.nativeEvent.text)}
              onBlur={() => commit(text)}
              maxLength={3}
              selectTextOnFocus
              style={[styles.value, { color: c.text }]}
            />
            {suffix ? <Text style={{ color: c.textMuted, fontSize: 12 }}>{suffix}</Text> : null}
          </View>
          <StepButton kind="plus" label={`Sumar ${label}`} disabled={value >= max} onStep={() => step(1)} />
        </View>
      </View>
      <FieldError message={error} />
    </View>
  );
}

/** Tiempo en minutos:segundos. Los botones suman o restan 5 s. */
export function DurationField({ label, valueSec, onChange, min, max, error, testID, step = 5 }: {
  label: string;
  valueSec: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  error?: string;
  testID?: string;
  step?: number;
}) {
  const { c } = useTheme();
  const [text, setText] = useState(formatClock(valueSec));
  const [shown, setShown] = useState(valueSec);
  const [localError, setLocalError] = useState<string | undefined>();
  if (shown !== valueSec) {
    setShown(valueSec);
    setText(formatClock(valueSec));
  }
  const latest = useRef(valueSec);
  useEffect(() => {
    latest.current = valueSec;
  }, [valueSec]);

  const commit = (t: string) => {
    const parsed = parseDuration(t);
    if (parsed === null) {
      setLocalError('Usa el formato mm:ss, por ejemplo 01:30.');
      return;
    }
    setLocalError(undefined);
    const v = clamp(parsed, min, max);
    setText(formatClock(v));
    onChange(v);
  };
  const doStep = (d: number) => {
    setLocalError(undefined);
    latest.current = clamp(latest.current + d, min, max);
    onChange(latest.current);
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: c.text }]} numberOfLines={2}>{label}</Text>
        <View style={styles.controls}>
          <StepButton kind="minus" label={`Restar 5 segundos a ${label}`} disabled={valueSec <= min} onStep={() => doStep(-step)} />
          <View style={[styles.valueBox, styles.valueBoxWide, { borderColor: error || localError ? c.danger : c.border, backgroundColor: c.surface }]}>
            <TextInput
              testID={testID}
              accessibilityLabel={`${label}, minutos y segundos`}
              keyboardType="numbers-and-punctuation"
              value={text}
              onChangeText={setText}
              onEndEditing={(e) => commit(e.nativeEvent.text)}
              onBlur={() => commit(text)}
              maxLength={5}
              selectTextOnFocus
              style={[styles.value, { color: c.text }]}
            />
          </View>
          <StepButton kind="plus" label={`Sumar 5 segundos a ${label}`} disabled={valueSec >= max} onStep={() => doStep(step)} />
        </View>
      </View>
      <FieldError message={localError ?? error} />
    </View>
  );
}

/** Acepta "90", "1:30" o "01:30". Devuelve segundos o null si no es válido. */
export function parseDuration(t: string): number | null {
  const s = t.trim();
  if (/^\d{1,4}$/.test(s)) return parseInt(s, 10);
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(s);
  if (!m) return null;
  const sec = parseInt(m[2], 10);
  if (sec > 59) return null;
  return parseInt(m[1], 10) * 60 + sec;
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 56 },
  label: { flex: 1, fontSize: 16, fontWeight: '700' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  step: { width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  valueBox: { width: 64, height: 50, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  valueBoxWide: { width: 88 },
  exRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, paddingLeft: spacing.sm, minHeight: 48 },
  exNum: { width: 22, fontWeight: '800', textAlign: 'center' },
  exName: { flex: 1, fontSize: 16, fontWeight: '700' },
  exBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  exInput: { flex: 1, height: 48, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: spacing.sm, fontSize: 16 },
  value: { fontSize: 22, fontWeight: '800', textAlign: 'center', fontVariant: ['tabular-nums'], width: '100%', padding: 0 },
});

/** Lista editable de nombres de ejercicios (agregar, subir, quitar). */
export function ExerciseListField({ value, onChange, perRound, error, testID }: {
  value: string[];
  onChange: (list: string[]) => void;
  perRound: number;
  error?: string;
  testID?: string;
}) {
  const { c } = useTheme();
  const [text, setText] = useState('');
  const [localError, setLocalError] = useState<string | undefined>();

  const add = () => {
    const name = text.trim();
    if (!name) {
      setLocalError('Escribe el nombre del ejercicio.');
      return;
    }
    if (name.length > LIMITS.exercise.max) {
      setLocalError(`Máximo ${LIMITS.exercise.max} caracteres.`);
      return;
    }
    if (value.length >= LIMITS.exercises.max) {
      setLocalError(`Máximo ${LIMITS.exercises.max} ejercicios.`);
      return;
    }
    onChange([...value, name]);
    setText('');
    setLocalError(undefined);
  };

  const move = (i: number) => {
    if (i === 0) return;
    const next = [...value];
    [next[i - 1], next[i]] = [next[i], next[i - 1]];
    onChange(next);
  };

  const hint = value.length === 0
    ? 'Opcional. Pon nombres para ver y oír qué ejercicio toca.'
    : value.length < perRound
      ? `Hay ${perRound} ejercicios por ronda: los nombres se repiten en orden.`
      : null;

  return (
    <View style={{ gap: spacing.sm }} testID={testID}>
      {value.map((name, i) => (
        <View key={`${i}-${name}`} style={[styles.exRow, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
          <Text style={[styles.exNum, { color: c.textMuted }]}>{i + 1}</Text>
          <Text style={[styles.exName, { color: c.text }]} numberOfLines={1}>{name}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={`Subir ${name}`} disabled={i === 0}
            onPress={() => move(i)} hitSlop={6} style={[styles.exBtn, { opacity: i === 0 ? 0.3 : 1 }]}>
            <ChevronUp color={c.text} size={22} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${name}`}
            onPress={() => onChange(value.filter((_, j) => j !== i))} hitSlop={6} style={styles.exBtn}>
            <X color={c.danger} size={22} />
          </Pressable>
        </View>
      ))}
      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
        <TextInput
          testID={testID ? `${testID}-input` : undefined}
          accessibilityLabel="Nuevo ejercicio"
          placeholder="Ej. Sentadillas"
          placeholderTextColor={c.textMuted}
          value={text}
          onChangeText={(t) => { setText(t); setLocalError(undefined); }}
          onSubmitEditing={add}
          returnKeyType="done"
          submitBehavior="submit"
          maxLength={LIMITS.exercise.max}
          style={[styles.exInput, { color: c.text, backgroundColor: c.surfaceAlt, borderColor: localError ?? error ? c.danger : c.border }]}
        />
        <Pressable testID={testID ? `${testID}-add` : undefined} accessibilityRole="button" accessibilityLabel="Agregar ejercicio"
          onPress={add} style={({ pressed }) => [styles.step, { backgroundColor: c.accent, borderColor: c.accent, opacity: pressed ? 0.7 : 1 }]}>
          <Plus color={c.onAccent} size={22} strokeWidth={2.5} />
        </Pressable>
      </View>
      {hint ? <Text style={{ color: c.textMuted }}>{hint}</Text> : null}
      <FieldError message={localError ?? error} />
    </View>
  );
}
