import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ArrowLeft, Mic, MicOff, Pause, Play, RotateCcw, Square } from 'lucide-react-native';
import { useApp } from '@/store/appStore';
import { useTheme } from '@/theme/useTheme';
import { radius, spacing } from '@/theme/colors';
import { phaseTitle } from '@/domain/timerEngine';
import { formatClock, formatDurationHuman } from '@/domain/format';
import type { VoiceCommand } from '@/domain/voiceCommands';
import { useTimerRunner, type RunResult } from '@/hooks/useTimerRunner';
import { useVoiceCommands, voiceStatusText } from '@/hooks/useVoiceCommands';
import { Button, ConfirmDialog, IconButton } from '@/components/ui';
import type { ActiveRun } from '@/store/appStore';

export default function RunScreen() {
  const run = useApp((s) => s.activeRun);
  const { c } = useTheme();
  if (!run) {
    return (
      <View style={[styles.center, { backgroundColor: c.background }]}>
        <Text style={{ color: c.text, fontSize: 18 }}>No hay ninguna rutina preparada.</Text>
        <Button label="Volver" onPress={() => router.replace('/')} />
      </View>
    );
  }
  return <Runner run={run} />;
}

function Runner({ run }: { run: ActiveRun }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const settings = useApp((s) => s.settings);
  const repos = useApp((s) => s.repos)!;
  const updateSettings = useApp((s) => s.updateSettings);
  const showToast = useApp((s) => s.showToast);
  const [result, setResult] = useState<RunResult | null>(null);
  const [confirmStop, setConfirmStop] = useState(false);
  const [focused, setFocused] = useState(true);

  const onEnd = useCallback((r: RunResult) => {
    setResult(r);
    if (r.workTotalSec < 5 && r.status === 'stopped') return; // no guarda inicios accidentales
    repos.sessions
      .add({ profileId: run.profileId, profileName: run.profileName, ...r })
      .catch(() => showToast('No se pudo guardar en el historial.', 'error'));
  }, [repos, run.profileId, run.profileName, showToast]);

  const { snap, play, pause, toggle, stop, phases } = useTimerRunner(run, settings, onEnd);

  // Arranca solo al abrir la pantalla.
  useEffect(() => {
    play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  const onVoice = useCallback((cmd: VoiceCommand) => {
    if (cmd === 'play') play();
    else if (cmd === 'pause') pause();
    else stop();
  }, [play, pause, stop]);

  const voiceOn = settings.voiceCommands && focused && snap.status !== 'finished';
  const voice = useVoiceCommands(voiceOn, onVoice);

  const finished = snap.status === 'finished';
  const exit = () => {
    if (!finished && snap.status !== 'idle') setConfirmStop(true);
    else router.back();
  };

  // Botón "atrás" de Android: pide confirmación si la rutina sigue.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!finished) {
        setConfirmStop(true);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [finished]);

  const kind = finished ? 'finished' : snap.phase?.kind ?? 'prepare';
  const bg = c.phase[kind];
  const fg = c.onPhase;
  const landscape = width > height;
  // El reloj ocupa ~3 veces su tamaño de letra a lo ancho ("00:00"); se ajusta para que nunca se corte.
  // En horizontal el reloj va centrado y usa casi todo el alto libre (barra arriba y controles abajo).
  const landscapeFreeH = height - insets.top - insets.bottom - LANDSCAPE_TOP_H - LANDSCAPE_BOTTOM_H - 40;
  const landscapeFreeW = width - insets.left - insets.right - spacing.md * 2;
  const clockSize = landscape
    ? Math.max(60, Math.min(landscapeFreeH / 0.98, landscapeFreeW / 3.1))
    : Math.min(width * 0.3, (width - spacing.md * 2) / 3.1, 240);
  const progress = snap.totalMs ? snap.elapsedTotalMs / snap.totalMs : 0;
  const next = phases[snap.phaseIndex + 1];
  const phaseText = snap.status === 'paused' ? 'EN PAUSA' : snap.phase ? phaseTitle(snap.phase).toUpperCase() : '';
  const countersText = snap.phase
    ? `Ronda ${snap.phase.round}/${run.config.rounds} · Ejercicio ${snap.phase.set}/${run.config.setsPerRound}`
    : '';
  const nextText = `${next ? `Sigue: ${phaseTitle(next)} ${formatClock(next.durationMs / 1000)}` : 'Última fase'}  ·  Total restante ${formatClock((snap.totalMs - snap.elapsedTotalMs) / 1000)}`;
  const clockLabel = `${snap.status === 'running' ? 'Pausar' : 'Reanudar'}. Quedan ${snap.remainingSec} segundos de ${snap.phase ? phaseTitle(snap.phase) : ''}`;

  if (finished && result) {
    return (
      <View style={[styles.full, { backgroundColor: c.phase.finished, paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg }]}>
        <StatusBar style="dark" />
        <View style={styles.summary}>
          <Text style={[styles.summaryTitle, { color: fg }]}>{result.status === 'completed' ? '¡Rutina terminada!' : 'Rutina detenida'}</Text>
          <Text style={{ color: fg, fontSize: 18, fontWeight: '700' }}>{run.profileName}</Text>
          <View style={[styles.stats, { borderColor: fg }]}>
            <Stat label="Rondas" value={`${result.roundsDone}/${run.config.rounds}`} color={fg} />
            <Stat label="Ejercicios" value={`${result.setsDone}/${run.config.rounds * run.config.setsPerRound}`} color={fg} />
            <Stat label="Tiempo" value={formatDurationHuman(result.workTotalSec)} color={fg} />
          </View>
          <Pressable accessibilityRole="button" onPress={() => { setResult(null); play(); }}
            style={[styles.bigBtn, { backgroundColor: fg }]}>
            <RotateCcw color={bg} size={26} />
            <Text style={{ color: bg, fontSize: 19, fontWeight: '900' }}>Repetir</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => router.back()} style={[styles.bigBtn, { borderColor: fg, borderWidth: 3 }]}>
            <Text style={{ color: fg, fontSize: 19, fontWeight: '900' }}>Salir</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const confirmDialog = (
    <ConfirmDialog
      visible={confirmStop}
      title="¿Terminar la rutina?"
      message="El progreso hasta ahora se guardará en tu historial."
      confirmLabel="Terminar"
      cancelLabel="Seguir entrenando"
      danger
      onCancel={() => setConfirmStop(false)}
      onConfirm={() => {
        setConfirmStop(false);
        stop();
      }}
    />
  );

  const voiceToggle = (
    <IconButton
      testID="toggle-voice"
      label={settings.voiceCommands ? 'Apagar comandos de voz' : 'Activar comandos de voz'}
      onPress={() => void updateSettings({ voiceCommands: !settings.voiceCommands })}
    >
      {settings.voiceCommands ? <Mic color={fg} size={26} /> : <MicOff color={fg} size={26} />}
    </IconButton>
  );

  if (landscape) {
    // Horizontal: el tiempo manda. Va centrado y lo más grande posible; lo demás queda en los bordes.
    return (
      <View style={[styles.full, {
        backgroundColor: bg,
        paddingTop: insets.top + spacing.xs,
        paddingBottom: insets.bottom + spacing.sm,
        paddingLeft: insets.left + spacing.md,
        paddingRight: insets.right + spacing.md,
      }]}>
        <StatusBar style="dark" hidden />
        <View style={[styles.topBar, { height: LANDSCAPE_TOP_H }]}>
          <IconButton label="Salir" onPress={exit}><ArrowLeft color={fg} size={28} /></IconButton>
          <Text testID="phase-text" adjustsFontSizeToFit numberOfLines={1}
            style={[styles.phase, styles.phaseLandscape, { color: fg }]}>
            {phaseText}
          </Text>
          {voiceToggle}
        </View>

        <Pressable testID="clock" accessibilityRole="button" accessibilityLabel={clockLabel} onPress={toggle}
          style={styles.clockLandscape}>
          <Text testID="clock-text" adjustsFontSizeToFit numberOfLines={1}
            style={[styles.clock, { color: fg, fontSize: clockSize, lineHeight: clockSize * 1.02 }]}>
            {formatClock(snap.remainingSec)}
          </Text>
        </Pressable>

        <View style={[styles.progressTrack, styles.progressThin, { borderColor: fg }]}>
          <View style={[styles.progressFill, { backgroundColor: fg, width: `${Math.min(100, progress * 100)}%` }]} />
        </View>
        <View style={[styles.bottomLandscape, { height: LANDSCAPE_BOTTOM_H }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[styles.counters, { color: fg }]} numberOfLines={1}>{countersText}</Text>
            <Text style={{ color: fg, fontWeight: '700' }} numberOfLines={1}>{nextText}</Text>
            {settings.voiceCommands ? (
              <Text style={{ color: fg, fontWeight: '600', fontSize: 12 }} numberOfLines={1}>{voiceStatusText[voice.status]}</Text>
            ) : null}
          </View>
          <Pressable testID="btn-stop" accessibilityRole="button" accessibilityLabel="Terminar rutina"
            onPress={() => setConfirmStop(true)} style={[styles.roundBtnSmall, { borderColor: fg }]}>
            <Square color={fg} size={22} fill={fg} />
          </Pressable>
          <Pressable testID="btn-toggle" accessibilityRole="button"
            accessibilityLabel={snap.status === 'running' ? 'Pausar' : 'Reanudar'}
            onPress={toggle} style={[styles.mainBtnSmall, { backgroundColor: fg }]}>
            {snap.status === 'running'
              ? <Pause color={bg} size={32} fill={bg} />
              : <Play color={bg} size={32} fill={bg} />}
          </Pressable>
        </View>
        {confirmDialog}
      </View>
    );
  }

  return (
    <View style={[styles.full, { backgroundColor: bg, paddingTop: insets.top, paddingBottom: insets.bottom + spacing.md }]}>
      <StatusBar style="dark" />
      <View style={styles.topBar}>
        <IconButton label="Salir" onPress={exit}><ArrowLeft color={fg} size={28} /></IconButton>
        <Text style={[styles.profileName, { color: fg }]} numberOfLines={1}>{run.profileName}</Text>
        {voiceToggle}
      </View>

      <View style={styles.body}>
        <Pressable
          testID="clock"
          accessibilityRole="button"
          accessibilityLabel={clockLabel}
          onPress={toggle}
          style={styles.clockArea}
        >
          <Text testID="phase-text" adjustsFontSizeToFit numberOfLines={1} style={[styles.phase, { color: fg }]}>
            {phaseText}
          </Text>
          <Text testID="clock-text" adjustsFontSizeToFit numberOfLines={1}
            style={[styles.clock, { color: fg, fontSize: clockSize, lineHeight: clockSize * 1.1 }]}>
            {formatClock(snap.remainingSec)}
          </Text>
          {snap.phase ? (
            <Text style={[styles.counters, { color: fg }]}>{countersText}</Text>
          ) : null}
        </Pressable>

        <View style={styles.controlsArea}>
          <View style={[styles.progressTrack, { borderColor: fg }]}>
            <View style={[styles.progressFill, { backgroundColor: fg, width: `${Math.min(100, progress * 100)}%` }]} />
          </View>
          <Text style={{ color: fg, fontWeight: '700', textAlign: 'center' }}>{nextText}</Text>
          <View style={styles.buttons}>
            <Pressable testID="btn-stop" accessibilityRole="button" accessibilityLabel="Terminar rutina"
              onPress={() => setConfirmStop(true)} style={[styles.roundBtn, { borderColor: fg }]}>
              <Square color={fg} size={30} fill={fg} />
            </Pressable>
            <Pressable testID="btn-toggle" accessibilityRole="button"
              accessibilityLabel={snap.status === 'running' ? 'Pausar' : 'Reanudar'}
              onPress={toggle} style={[styles.mainBtn, { backgroundColor: fg }]}>
              {snap.status === 'running'
                ? <Pause color={bg} size={44} fill={bg} />
                : <Play color={bg} size={44} fill={bg} />}
            </Pressable>
            <View style={styles.roundBtnPlaceholder} />
          </View>
          {settings.voiceCommands ? (
            <View style={[styles.voice, { backgroundColor: 'rgba(0,0,0,0.12)' }]}>
              <Mic color={fg} size={16} />
              <Text style={{ color: fg, fontWeight: '600', flex: 1 }} numberOfLines={2}>
                {voiceStatusText[voice.status]}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {confirmDialog}
    </View>
  );
}

const LANDSCAPE_TOP_H = 52;
const LANDSCAPE_BOTTOM_H = 76;

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={{ alignItems: 'center', flex: 1 }}>
      <Text style={{ color, fontSize: 24, fontWeight: '900' }}>{value}</Text>
      <Text style={{ color, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  full: { flex: 1, paddingHorizontal: spacing.md },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  profileName: { flex: 1, textAlign: 'center', fontSize: 17, fontWeight: '800' },
  body: { flex: 1, justifyContent: 'space-between' },
  phaseLandscape: { flex: 1, textAlign: 'center', fontSize: 34 },
  clockLandscape: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  progressThin: { height: 10, borderRadius: 5 },
  bottomLandscape: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  mainBtnSmall: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  roundBtnSmall: { width: 56, height: 56, borderRadius: 28, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  clockArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  phase: { fontSize: 30, fontWeight: '900', letterSpacing: 3, textAlign: 'center', maxWidth: '100%' },
  clock: { fontWeight: '900', fontVariant: ['tabular-nums'], letterSpacing: -2 },
  counters: { fontSize: 20, fontWeight: '800' },
  controlsArea: { gap: spacing.md },
  progressTrack: { height: 14, borderRadius: 7, borderWidth: 2, overflow: 'hidden' },
  progressFill: { height: '100%' },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xl },
  mainBtn: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  roundBtn: { width: 72, height: 72, borderRadius: 36, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  roundBtnPlaceholder: { width: 72, height: 72 },
  voice: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md },
  summary: { flex: 1, justifyContent: 'center', gap: spacing.md, maxWidth: 480, width: '100%', alignSelf: 'center' },
  summaryTitle: { fontSize: 34, fontWeight: '900', textAlign: 'center' },
  stats: { flexDirection: 'row', borderTopWidth: 2, borderBottomWidth: 2, paddingVertical: spacing.md, marginVertical: spacing.md },
  bigBtn: { minHeight: 60, borderRadius: radius.md, flexDirection: 'row', gap: spacing.sm, alignItems: 'center', justifyContent: 'center' },
});
