import * as Speech from 'expo-speech';

let language = 'es-ES';
let resolved = false;

/** Elige la mejor voz en español disponible: latinoamericana primero, luego cualquier español. */
export async function initSpeech(): Promise<string | null> {
  try {
    const voices = await Speech.getAvailableVoicesAsync();
    const es = voices.filter((v) => v.language?.toLowerCase().startsWith('es'));
    const pick =
      es.find((v) => /es[-_](419|mx|co|us|ar|cl|pe)/i.test(v.language)) ??
      es.find((v) => /es[-_]es/i.test(v.language)) ??
      es[0];
    if (pick) language = pick.language;
    resolved = true;
    return pick?.language ?? null;
  } catch {
    resolved = true;
    return null;
  }
}

export function say(text: string, opts: { interrupt?: boolean } = {}) {
  if (!resolved) void initSpeech();
  try {
    if (opts.interrupt) void Speech.stop();
    Speech.speak(text, { language, rate: 1.05, pitch: 1.0 });
  } catch {
    /* sin voz disponible: la app sigue con sonidos y vibración */
  }
}

export function stopSpeaking() {
  void Speech.stop();
}
