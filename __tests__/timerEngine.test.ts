import { progressOf } from '@/domain/progress';
import {
  advance, buildPhases, initialState, pause, snapshot, start, stop, totalDurationMs, upcomingTransitions,
  type TimerConfig,
} from '@/domain/timerEngine';

const cfg: TimerConfig = { rounds: 2, setsPerRound: 3, workSec: 30, restSetSec: 10, restRoundSec: 60, prepareSec: 5 };

describe('buildPhases', () => {
  it('genera preparación, trabajo, descansos y descanso largo en orden', () => {
    const kinds = buildPhases(cfg).map((p) => p.kind);
    expect(kinds).toEqual([
      'prepare',
      'work', 'rest', 'work', 'rest', 'work', 'roundRest',
      'work', 'rest', 'work', 'rest', 'work',
    ]);
  });

  it('numera rondas y series', () => {
    const works = buildPhases(cfg).filter((p) => p.kind === 'work').map((p) => `${p.round}.${p.set}`);
    expect(works).toEqual(['1.1', '1.2', '1.3', '2.1', '2.2', '2.3']);
  });

  it('omite fases de 0 segundos y no termina con descanso', () => {
    const p = buildPhases({ ...cfg, prepareSec: 0, restSetSec: 0, restRoundSec: 0 });
    expect(p.every((x) => x.kind === 'work')).toBe(true);
    expect(p).toHaveLength(6);
  });

  it('usa el descanso corto entre rondas si el largo es 0', () => {
    const p = buildPhases({ ...cfg, prepareSec: 0, rounds: 2, setsPerRound: 1, restRoundSec: 0 });
    expect(p.map((x) => x.kind)).toEqual(['work', 'rest', 'work']);
  });

  it('calcula la duración total', () => {
    // 5 + 6*30 + 4*10 + 60 = 285 s
    expect(totalDurationMs(buildPhases(cfg))).toBe(285_000);
  });
});

describe('ejecución', () => {
  const phases = buildPhases(cfg);

  it('cuenta hacia atrás y cambia de fase con la hora real', () => {
    let s = start(phases, initialState(phases), 0);
    expect(snapshot(phases, s, 0).remainingSec).toBe(5);
    expect(snapshot(phases, s, 4_200).remainingSec).toBe(1);
    const at = snapshot(phases, s, 5_000);
    expect(at.phase?.kind).toBe('work');
    expect(at.remainingSec).toBe(30);
    s = advance(phases, s, 20_000);
    expect(snapshot(phases, s, 20_000).remainingSec).toBe(15);
  });

  it('salta varias fases si la app estuvo en segundo plano', () => {
    const s = start(phases, initialState(phases), 0);
    // 5 + 30 + 10 + 30 + 2 = 77 s -> segunda serie de descanso, quedan 8 s
    const snap = snapshot(phases, s, 77_000);
    expect(snap.phaseIndex).toBe(4);
    expect(snap.phase?.kind).toBe('rest');
    expect(snap.remainingSec).toBe(8);
  });

  it('pausa congela el tiempo y reanuda donde quedó', () => {
    let s = start(phases, initialState(phases), 0);
    s = pause(phases, s, 12_000); // 7 s dentro del primer trabajo
    expect(s.status).toBe('paused');
    expect(snapshot(phases, s, 500_000).remainingSec).toBe(23);
    s = start(phases, s, 500_000);
    expect(snapshot(phases, s, 503_000).remainingSec).toBe(20);
  });

  it('termina al final de la última fase', () => {
    const s = start(phases, initialState(phases), 0);
    const snap = snapshot(phases, s, 285_000);
    expect(snap.status).toBe('finished');
    expect(snap.elapsedTotalMs).toBe(285_000);
  });

  it('stop vuelve al inicio', () => {
    const s = stop(phases);
    expect(s.status).toBe('idle');
    expect(s.phaseIndex).toBe(0);
  });

  it('play estando terminado reinicia', () => {
    let s = start(phases, initialState(phases), 0);
    s = advance(phases, s, 999_000);
    expect(s.status).toBe('finished');
    s = start(phases, s, 1_000_000);
    expect(snapshot(phases, s, 1_000_000).phaseIndex).toBe(0);
  });

  it('lista los próximos cambios de fase para notificaciones', () => {
    const s = start(phases, initialState(phases), 0);
    const t = upcomingTransitions(phases, s, 0);
    expect(t[0]).toEqual({ at: 5_000, nextIndex: 1 });
    expect(t[t.length - 1]).toEqual({ at: 285_000, nextIndex: phases.length });
  });
});


describe('progressOf', () => {
  const phases = buildPhases(cfg);
  it('cuenta series y trabajo hechos', () => {
    const s = start(phases, initialState(phases), 0);
    // 5 + 30 + 10 + 12 => segunda serie de trabajo, 12 s hechos
    const p = progressOf(phases, snapshot(phases, s, 57_000), cfg.setsPerRound);
    expect(p).toEqual({ setsDone: 1, roundsDone: 0, workTotalSec: 42 });
  });
  it('al terminar cuenta todo', () => {
    const s = start(phases, initialState(phases), 0);
    expect(progressOf(phases, snapshot(phases, s, 300_000), cfg.setsPerRound)).toEqual({ setsDone: 6, roundsDone: 2, workTotalSec: 180 });
  });
});
