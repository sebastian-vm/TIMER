export type VoiceCommand = 'play' | 'pause' | 'stop';

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Palabras o frases que activan cada comando (ya normalizadas). */
const PATTERNS: { cmd: VoiceCommand; re: RegExp }[] = [
  { cmd: 'play', re: /\b(dale play|dale plei|dale ple|dale|play|plei|continua|sigue)\b/g },
  { cmd: 'pause', re: /\b(detente|detenete|pausa|pausar)\b/g },
  { cmd: 'stop', re: /\b(stop|estop|alto total|termina)\b/g },
];

/**
 * Devuelve el ÚLTIMO comando que aparece en el texto reconocido.
 * Si la persona dice "detente... no, dale play", gana "dale play".
 */
export function detectCommand(transcript: string): VoiceCommand | null {
  const t = normalize(transcript);
  if (!t) return null;
  let best: { cmd: VoiceCommand; pos: number } | null = null;
  for (const { cmd, re } of PATTERNS) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
      if (!best || m.index >= best.pos) best = { cmd, pos: m.index };
    }
  }
  return best?.cmd ?? null;
}

/**
 * Evita ejecutar el mismo comando varias veces por los resultados parciales
 * que el reconocedor envía mientras la persona habla.
 */
export class CommandDebouncer {
  private lastCmd: VoiceCommand | null = null;
  private lastAt = 0;
  constructor(private readonly windowMs = 1500) {}

  accept(cmd: VoiceCommand, now: number): boolean {
    if (cmd === this.lastCmd && now - this.lastAt < this.windowMs) return false;
    this.lastCmd = cmd;
    this.lastAt = now;
    return true;
  }

  reset() {
    this.lastCmd = null;
    this.lastAt = 0;
  }
}
