import type { Phase, Snapshot } from './timerEngine';

/** Cuenta rondas, ejercicios y segundos de trabajo completados hasta el momento. */
export function progressOf(phases: Phase[], snap: Snapshot, setsPerRound: number) {
  let setsDone = 0;
  let workMs = 0;
  const lastIdx = snap.status === 'finished' ? phases.length : snap.phaseIndex;
  for (let i = 0; i < lastIdx; i++) {
    if (phases[i].kind === 'work') {
      setsDone++;
      workMs += phases[i].durationMs;
    }
  }
  const cur = phases[snap.phaseIndex];
  if (snap.status !== 'finished' && cur?.kind === 'work') workMs += cur.durationMs - snap.remainingMs;
  return {
    setsDone,
    roundsDone: Math.floor(setsDone / Math.max(1, setsPerRound)),
    workTotalSec: Math.round(workMs / 1000),
  };
}
