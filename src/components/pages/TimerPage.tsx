import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { Play, Save, X } from 'lucide-react-native';
import { useApp } from '@/store/appStore';
import { useTheme } from '@/theme/useTheme';
import { spacing } from '@/theme/colors';
import { buildPhases, totalDurationMs, type TimerConfig } from '@/domain/timerEngine';
import { LIMITS, timerConfigSchema, toFieldErrors, type FieldErrors } from '@/domain/validation';
import { formatDurationHuman } from '@/domain/format';
import { Logo } from '@/components/Logo';
import { DurationField, ExerciseListField, NumberField } from '@/components/fields';
import { Button, Card, Chip, SectionTitle } from '@/components/ui';

export function TimerPage() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const config = useApp((s) => s.config);
  const setConfig = useApp((s) => s.setConfig);
  const loaded = useApp((s) => s.loadedProfile);
  const startRun = useApp((s) => s.startRun);
  const showToast = useApp((s) => s.showToast);
  const [errors, setErrors] = useState<FieldErrors>({});

  const set = (k: keyof TimerConfig) => (v: number) => {
    setErrors((e) => ({ ...e, [k]: undefined }));
    setConfig({ ...config, [k]: v });
  };

  const setExercises = (list: string[]) => {
    setErrors((e) => ({ ...e, exercises: undefined }));
    // Si la lista crece más que los ejercicios por ronda, se ajusta para que todos se usen.
    setConfig({ ...config, exercises: list, setsPerRound: Math.max(config.setsPerRound, list.length) });
  };

  const summary = useMemo(() => {
    const phases = buildPhases(config);
    return { total: totalDurationMs(phases) / 1000, sets: config.rounds * config.setsPerRound };
  }, [config]);

  const onStart = () => {
    const r = timerConfigSchema.safeParse(config);
    if (!r.success) {
      setErrors(toFieldErrors(r.error));
      showToast('Revisa los valores marcados en rojo.', 'error');
      return;
    }
    startRun({
      config: r.data,
      profileId: loaded?.id ?? null,
      profileName: loaded?.name ?? 'Rutina rápida',
      countdownFromSec: loaded?.countdownFromSec ?? null,
    });
    router.push('/run');
  };

  const wide = width >= 700;

  return (
    <ScrollView contentContainerStyle={[styles.content, wide && styles.contentWide]} keyboardShouldPersistTaps="handled">
      <View style={styles.header}>
        <Logo size={56} stroke={c.text} accent={c.accent} face={c.phase.prepare} />
        <View>
          <Text style={[styles.title, { color: c.text }]}>TIMER</Text>
          <Text style={{ color: c.textMuted }}>Configura tu rutina</Text>
        </View>
      </View>

      {loaded ? (
        <View style={{ flexDirection: 'row' }}>
          <Chip label={`Perfil: ${loaded.name}`} active onRemove={() => setConfig({ ...config })} />
        </View>
      ) : null}

      <View style={[wide && { flexDirection: 'row', gap: spacing.md }]}>
        <Card style={wide && { flex: 1 }}>
          <SectionTitle>Estructura</SectionTitle>
          <NumberField testID="field-rounds" label="Rondas" value={config.rounds} onChange={set('rounds')}
            min={LIMITS.rounds.min} max={LIMITS.rounds.max} error={errors.rounds} />
          <NumberField testID="field-sets" label="Ejercicios por ronda" value={config.setsPerRound} onChange={set('setsPerRound')}
            min={LIMITS.setsPerRound.min} max={LIMITS.setsPerRound.max} error={errors.setsPerRound} />
          <DurationField testID="field-prepare" label="Preparación" valueSec={config.prepareSec} onChange={set('prepareSec')}
            min={LIMITS.prepareSec.min} max={LIMITS.prepareSec.max} error={errors.prepareSec} />
        </Card>
        <Card style={[wide ? { flex: 1 } : { marginTop: spacing.md }]}>
          <SectionTitle>Tiempos</SectionTitle>
          <DurationField testID="field-work" label="Tiempo ejercicio" valueSec={config.workSec} onChange={set('workSec')}
            min={LIMITS.workSec.min} max={LIMITS.workSec.max} error={errors.workSec} />
          <DurationField testID="field-rest" label="Descanso entre ejercicios" valueSec={config.restSetSec} onChange={set('restSetSec')}
            min={LIMITS.restSetSec.min} max={LIMITS.restSetSec.max} error={errors.restSetSec} />
          <DurationField testID="field-round-rest" label="Descanso entre rondas" valueSec={config.restRoundSec}
            onChange={set('restRoundSec')} min={LIMITS.restRoundSec.min} max={LIMITS.restRoundSec.max} error={errors.restRoundSec} />
        </Card>
      </View>

      <Card>
        <SectionTitle>Lista de ejercicios</SectionTitle>
        <ExerciseListField testID="field-exercises" value={config.exercises ?? []} onChange={setExercises}
          perRound={config.setsPerRound} error={errors.exercises} />
      </Card>

      <View style={[styles.summary, { backgroundColor: c.surfaceAlt }]}>
        <Text style={{ color: c.textMuted, fontWeight: '600' }}>Duración total</Text>
        <Text testID="total-duration" style={{ color: c.text, fontSize: 24, fontWeight: '900' }}>
          {formatDurationHuman(summary.total)}
        </Text>
        <Text style={{ color: c.textMuted }}>{summary.sets} ejercicios en total</Text>
      </View>

      <Button testID="btn-start" big label="Iniciar" icon={<Play color={c.onAccent} size={24} fill={c.onAccent} />} onPress={onStart} />
      <Button
        testID="btn-save-profile"
        variant="secondary"
        label="Guardar como perfil"
        icon={<Save color={c.text} size={20} />}
        onPress={() => router.push({ pathname: '/profile/[id]', params: { id: 'new', fromConfig: '1' } })}
      />
      {loaded ? (
        <Button variant="ghost" label="Soltar perfil" icon={<X color={c.text} size={18} />} onPress={() => setConfig({ ...config })} />
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl },
  contentWide: { maxWidth: 1000, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: { fontSize: 30, fontWeight: '900', letterSpacing: 5 },
  summary: { borderRadius: 18, padding: spacing.md, alignItems: 'center', gap: 2 },
});
