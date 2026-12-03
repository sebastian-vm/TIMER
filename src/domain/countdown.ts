import type { PhaseKind } from './timerEngine';

export interface CountdownSettings {
  /** Segundo en el que empieza el conteo (0 = desactivado). */
  fromSec: number;
  inRest: boolean;
}

/**
 * Decide si hay que decir un número en voz alta. Devuelve el número o null.
 * `spoken` guarda las claves ya dichas ("fase:segundo") para no repetir.
 */
export function countdownToSpeak(
  kind: PhaseKind,
  phaseIndex: number,
  remainingSec: number,
  settings: CountdownSettings,
  spoken: Set<string>,
): number | null {
  if (settings.fromSec <= 0) return null;
  if ((kind === 'rest' || kind === 'roundRest') && !settings.inRest) return null;
  if (remainingSec < 1 || remainingSec > settings.fromSec) return null;
  const key = `${phaseIndex}:${remainingSec}`;
  if (spoken.has(key)) return null;
  spoken.add(key);
  return remainingSec;
}
