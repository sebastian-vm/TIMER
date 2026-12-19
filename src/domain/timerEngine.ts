/**
 * Motor del timer: lógica pura, sin dependencias de React ni de la plataforma.
 * El tiempo se calcula con marcas de reloj reales (ms), así no se desfasa
 * aunque los "ticks" lleguen tarde o la app pase un rato en segundo plano.
 */

export type PhaseKind = 'prepare' | 'work' | 'rest' | 'roundRest';

export interface TimerConfig {
  rounds: number;
  setsPerRound: number;
  workSec: number;
  restSetSec: number;
  restRoundSec: number;
  prepareSec: number;
  /** Nombres de los ejercicios, en orden. Si hay menos que ejercicios por ronda, se repiten. */
  exercises?: string[];
}

/** Nombre del ejercicio número `set` (1..n) según la lista, o null si no hay lista. */
export function exerciseNameFor(exercises: string[] | undefined, set: number): string | null {
  if (!exercises || exercises.length === 0) return null;
  return exercises[(set - 1) % exercises.length] ?? null;
}

export interface Phase {
  kind: PhaseKind;
  durationMs: number;
  /** Ronda (1..rounds) a la que pertenece la fase. */
  round: number;
  /** Ejercicio (1..setsPerRound) al que pertenece la fase. */
  set: number;
  /** Nombre del ejercicio (solo fases de trabajo con lista de ejercicios). */
  exercise?: string;
}

export type RunStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface RunState {
  status: RunStatus;
  phaseIndex: number;
  /** Tiempo restante de la fase actual en el instante `anchorAt`. */
  remainingAtAnchorMs: number;
  /** Instante (ms) en que se fijó `remainingAtAnchorMs`; solo cuenta si está corriendo. */
  anchorAt: number;
}

export interface Snapshot {
  status: RunStatus;
  phaseIndex: number;
  phase: Phase | null;
  remainingMs: number;
  /** Segundos que se muestran en pantalla (redondeo hacia arriba). */
  remainingSec: number;
  elapsedTotalMs: number;
  totalMs: number;
}

export function buildPhases(c: TimerConfig): Phase[] {
  const phases: Phase[] = [];
  if (c.prepareSec > 0) {
    phases.push({ kind: 'prepare', durationMs: c.prepareSec * 1000, round: 1, set: 1 });
  }
  for (let r = 1; r <= c.rounds; r++) {
    for (let s = 1; s <= c.setsPerRound; s++) {
      const exercise = exerciseNameFor(c.exercises, s);
      phases.push({ kind: 'work', durationMs: c.workSec * 1000, round: r, set: s, ...(exercise ? { exercise } : {}) });
      const lastSet = s === c.setsPerRound;
      const lastRound = r === c.rounds;
      if (!lastSet) {
        if (c.restSetSec > 0) phases.push({ kind: 'rest', durationMs: c.restSetSec * 1000, round: r, set: s });
      } else if (!lastRound) {
        if (c.restRoundSec > 0) {
          phases.push({ kind: 'roundRest', durationMs: c.restRoundSec * 1000, round: r, set: s });
        } else if (c.restSetSec > 0) {
          phases.push({ kind: 'rest', durationMs: c.restSetSec * 1000, round: r, set: s });
        }
      }
    }
  }
  return phases;
}

export function totalDurationMs(phases: Phase[]): number {
  return phases.reduce((acc, p) => acc + p.durationMs, 0);
}

export function initialState(phases: Phase[]): RunState {
  return { status: 'idle', phaseIndex: 0, remainingAtAnchorMs: phases[0]?.durationMs ?? 0, anchorAt: 0 };
}

/** Avanza el estado hasta `now`, saltando las fases que ya terminaron. */
export function advance(phases: Phase[], s: RunState, now: number): RunState {
  if (s.status !== 'running') return s;
  let idx = s.phaseIndex;
  let remaining = s.remainingAtAnchorMs - (now - s.anchorAt);
  while (remaining <= 0) {
    if (idx >= phases.length - 1) {
      return { status: 'finished', phaseIndex: phases.length - 1, remainingAtAnchorMs: 0, anchorAt: now };
    }
    idx += 1;
    remaining += phases[idx].durationMs;
  }
  return { status: 'running', phaseIndex: idx, remainingAtAnchorMs: remaining, anchorAt: now };
}

export function start(phases: Phase[], s: RunState, now: number): RunState {
  if (phases.length === 0) return s;
  if (s.status === 'idle' || s.status === 'finished') {
    return { status: 'running', phaseIndex: 0, remainingAtAnchorMs: phases[0].durationMs, anchorAt: now };
  }
  if (s.status === 'paused') {
    return { ...s, status: 'running', anchorAt: now };
  }
  return s;
}

export function pause(phases: Phase[], s: RunState, now: number): RunState {
  if (s.status !== 'running') return s;
  const a = advance(phases, s, now);
  if (a.status === 'finished') return a;
  return { ...a, status: 'paused' };
}

export function stop(phases: Phase[]): RunState {
  return initialState(phases);
}

export function snapshot(phases: Phase[], s: RunState, now: number): Snapshot {
  const a = advance(phases, s, now);
  const remainingMs = a.status === 'running' ? a.remainingAtAnchorMs : a.remainingAtAnchorMs;
  const phase = phases[a.phaseIndex] ?? null;
  const totalMs = totalDurationMs(phases);
  let before = 0;
  for (let i = 0; i < a.phaseIndex; i++) before += phases[i].durationMs;
  const elapsedTotalMs =
    a.status === 'finished' ? totalMs : before + ((phase?.durationMs ?? 0) - Math.max(0, remainingMs));
  return {
    status: a.status,
    phaseIndex: a.phaseIndex,
    phase,
    remainingMs: Math.max(0, remainingMs),
    remainingSec: Math.max(0, Math.ceil(remainingMs / 1000)),
    elapsedTotalMs,
    totalMs,
  };
}

/** Lista de cambios de fase que ocurrirán desde `now` (para notificaciones en segundo plano). */
export function upcomingTransitions(phases: Phase[], s: RunState, now: number): { at: number; nextIndex: number }[] {
  const a = advance(phases, s, now);
  if (a.status !== 'running') return [];
  const out: { at: number; nextIndex: number }[] = [];
  let t = now + a.remainingAtAnchorMs;
  for (let i = a.phaseIndex + 1; i <= phases.length; i++) {
    out.push({ at: t, nextIndex: i });
    if (i < phases.length) t += phases[i].durationMs;
  }
  return out;
}

/** Próxima fase de ejercicio después de `index` (para mostrar "Sigue: …" en los descansos). */
export function nextWorkPhase(phases: Phase[], index: number): Phase | null {
  for (let i = index + 1; i < phases.length; i++) if (phases[i].kind === 'work') return phases[i];
  return null;
}

/** Texto de la fase: el nombre del ejercicio si lo tiene, o la etiqueta genérica. */
export function phaseTitle(p: Phase): string {
  return p.exercise ?? phaseLabels[p.kind];
}

export const phaseLabels: Record<PhaseKind, string> = {
  prepare: 'Prepárate',
  work: 'Ejercicio',
  rest: 'Descanso',
  roundRest: 'Descanso largo',
};
