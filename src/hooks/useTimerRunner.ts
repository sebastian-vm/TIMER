import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  buildPhases, initialState, nextWorkPhase, pause as pauseState, phaseLabels, phaseTitle, snapshot, start as startState,
  stop as stopState, upcomingTransitions, type RunState, type Snapshot,
} from '@/domain/timerEngine';
import { countdownToSpeak } from '@/domain/countdown';
import { progressOf } from '@/domain/progress';
import type { ActiveRun } from '@/store/appStore';
import type { AppSettings } from '@/data/types';
import { say, stopSpeaking } from '@/services/speech';
import { beepLong } from '@/services/audio';
import { vibratePhaseChange } from '@/services/haptics';
import { cancelPhaseAlerts, schedulePhaseAlerts } from '@/services/notifications';

const KEEP_AWAKE_TAG = 'timer-run';
const TICK_MS = 100;

export interface RunResult {
  status: 'completed' | 'stopped';
  startedAt: string;
  endedAt: string;
  roundsDone: number;
  setsDone: number;
  workTotalSec: number;
}

export function useTimerRunner(run: ActiveRun, settings: AppSettings, onEnd: (r: RunResult) => void) {
  const phases = useMemo(() => buildPhases(run.config), [run.config]);
  const stateRef = useRef<RunState>(initialState(phases));
  const [snap, setSnap] = useState<Snapshot>(() => snapshot(phases, initialState(phases), 0));
  const spoken = useRef(new Set<string>());
  const lastPhase = useRef<number>(-1);
  const startedAt = useRef<string | null>(null);
  const ended = useRef(false);
  const settingsRef = useRef(settings);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    settingsRef.current = settings;
    onEndRef.current = onEnd;
  });

  const countdownFrom = run.countdownFromSec ?? settings.countdownFromSec;

  const finish = useCallback((status: 'completed' | 'stopped', s: Snapshot) => {
    if (ended.current || !startedAt.current) return;
    ended.current = true;
    const p = progressOf(phases, s, run.config.setsPerRound);
    onEndRef.current({ status, startedAt: startedAt.current, endedAt: new Date().toISOString(), ...p });
  }, [phases, run.config.setsPerRound]);

  // Efectos al entrar en una fase nueva: sonido, vibración y anuncio.
  const onPhaseEnter = useCallback((s: Snapshot) => {
    const st = settingsRef.current;
    if (st.sound) beepLong();
    if (st.vibration) vibratePhaseChange();
    if (s.status === 'finished') {
      say('¡Rutina terminada! Buen trabajo.');
      return;
    }
    if (st.announcePhases && s.phase) {
      if (s.phase.kind === 'work') {
        say(`${phaseTitle(s.phase)}. Ronda ${s.phase.round}, ejercicio ${s.phase.set}`);
      } else {
        const next = nextWorkPhase(phases, s.phaseIndex);
        say(phaseLabels[s.phase.kind] + (next?.exercise ? `. Sigue ${next.exercise}` : ''));
      }
    }
  }, [phases]);

  const tick = useCallback(() => {
    const now = Date.now();
    const s = snapshot(phases, stateRef.current, now);
    const changed = s.phaseIndex !== lastPhase.current || (s.status === 'finished' && lastPhase.current !== -2);
    if (stateRef.current.status === 'running' || s.status === 'finished') {
      if (changed) {
        lastPhase.current = s.status === 'finished' ? -2 : s.phaseIndex;
        onPhaseEnter(s);
      } else if (s.phase && s.status === 'running') {
        const n = countdownToSpeak(s.phase.kind, s.phaseIndex, s.remainingSec,
          { fromSec: countdownFrom, inRest: settingsRef.current.countdownInRest }, spoken.current);
        if (n !== null) say(String(n));
      }
    }
    if (s.status === 'finished' && stateRef.current.status !== 'finished') {
      stateRef.current = { ...stateRef.current, status: 'finished' };
      finish('completed', s);
    }
    setSnap(s);
  }, [phases, onPhaseEnter, countdownFrom, finish]);

  const play = useCallback(() => {
    const now = Date.now();
    if (stateRef.current.status === 'finished' || stateRef.current.status === 'idle') {
      spoken.current.clear();
      lastPhase.current = -1;
      ended.current = false;
      startedAt.current = new Date(now).toISOString();
    }
    stateRef.current = startState(phases, stateRef.current, now);
    tick();
  }, [phases, tick]);

  const pause = useCallback(() => {
    stateRef.current = pauseState(phases, stateRef.current, Date.now());
    stopSpeaking();
    tick();
  }, [phases, tick]);

  const toggle = useCallback(() => {
    if (stateRef.current.status === 'running') pause();
    else play();
  }, [pause, play]);

  /** "Stop": termina la rutina y la registra como detenida. */
  const stop = useCallback(() => {
    const s = snapshot(phases, stateRef.current, Date.now());
    if (stateRef.current.status !== 'idle' && stateRef.current.status !== 'finished') finish('stopped', s);
    stateRef.current = stopState(phases);
    stopSpeaking();
    lastPhase.current = -1;
    setSnap({ ...snapshot(phases, stateRef.current, Date.now()), status: 'finished' });
    stateRef.current = { ...stateRef.current, status: 'finished' };
  }, [phases, finish]);

  // Reloj: un tick cada 100 ms mientras corre.
  useEffect(() => {
    if (snap.status !== 'running') return;
    const id = setInterval(tick, TICK_MS);
    return () => clearInterval(id);
  }, [snap.status, tick]);

  // M2: la pantalla no se apaga mientras el reloj corre o está en pausa.
  useEffect(() => {
    const active = snap.status === 'running' || snap.status === 'paused';
    if (active) activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    else deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
  }, [snap.status]);

  useEffect(() => () => {
    deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    stopSpeaking();
    void cancelPhaseAlerts();
  }, []);

  // Segundo plano: avisos programados; al volver se recalcula con la hora real.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background' && stateRef.current.status === 'running') {
        void schedulePhaseAlerts(phases, upcomingTransitions(phases, stateRef.current, Date.now()));
      } else if (st === 'active') {
        void cancelPhaseAlerts();
        // Evita que se anuncien en cadena las fases que pasaron mientras no mirabas.
        const s = snapshot(phases, stateRef.current, Date.now());
        if (s.phaseIndex !== lastPhase.current && s.status === 'running') {
          lastPhase.current = s.phaseIndex;
        }
        tick();
      }
    });
    return () => sub.remove();
  }, [phases, tick]);

  return { phases, snap, play, pause, toggle, stop, countdownFrom };
}
