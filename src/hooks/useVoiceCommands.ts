import { useCallback, useEffect, useRef, useState } from 'react';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { CommandDebouncer, detectCommand, type VoiceCommand } from '@/domain/voiceCommands';

export type VoiceStatus = 'off' | 'starting' | 'listening' | 'unavailable' | 'denied' | 'error';

const ERRORS_TO_RETRY = new Set(['no-speech', 'speech-timeout', 'aborted', 'interrupted', 'busy', 'client', 'network']);

/**
 * Escucha continuamente los comandos "Dale play", "Detente" y "Stop" mientras `enabled` sea true.
 * Reinicia el reconocimiento cuando el sistema lo corta por silencio.
 */
export function useVoiceCommands(enabled: boolean, onCommand: (cmd: VoiceCommand) => void) {
  const [status, setStatus] = useState<VoiceStatus>('off');
  const [lastHeard, setLastHeard] = useState('');
  const enabledRef = useRef(enabled);
  const onCommandRef = useRef(onCommand);
  const debouncer = useRef(new CommandDebouncer(1500));
  const failures = useRef(0);
  const restartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    onCommandRef.current = onCommand;
    enabledRef.current = enabled;
  });

  const startRecognition = useCallback(() => {
    if (!enabledRef.current) return;
    setStatus('starting');
    try {
      ExpoSpeechRecognitionModule.start({
        lang: 'es-MX',
        interimResults: true,
        continuous: true,
        maxAlternatives: 1,
        addsPunctuation: false,
        contextualStrings: ['dale play', 'detente', 'stop'],
        // Permite que suenen la voz del conteo y tu música mientras escucha.
        iosCategory: {
          category: 'playAndRecord',
          categoryOptions: ['defaultToSpeaker', 'allowBluetooth', 'mixWithOthers'],
          mode: 'default',
        },
      });
    } catch {
      setStatus('error');
    }
  }, []);

  const scheduleRestart = useCallback(
    (delay: number) => {
      if (restartTimer.current) clearTimeout(restartTimer.current);
      restartTimer.current = setTimeout(startRecognition, delay);
    },
    [startRecognition],
  );

  useSpeechRecognitionEvent('start', () => {
    failures.current = 0;
    setStatus('listening');
  });

  useSpeechRecognitionEvent('result', (ev) => {
    const transcript = ev.results[0]?.transcript ?? '';
    if (!transcript) return;
    const cmd = detectCommand(transcript);
    if (cmd && debouncer.current.accept(cmd, Date.now())) {
      setLastHeard(transcript);
      onCommandRef.current(cmd);
    }
  });

  useSpeechRecognitionEvent('end', () => {
    if (enabledRef.current) scheduleRestart(250);
    else setStatus('off');
  });

  useSpeechRecognitionEvent('error', (ev) => {
    if (ev.error === 'not-allowed') {
      setStatus('denied');
      return;
    }
    if (ev.error === 'language-not-supported' || ev.error === 'service-not-allowed') {
      setStatus('unavailable');
      return;
    }
    if (ERRORS_TO_RETRY.has(ev.error) && enabledRef.current) {
      failures.current += 1;
      // Reintenta con espera creciente, hasta 8 fallos seguidos.
      if (failures.current <= 8) scheduleRestart(Math.min(4000, 300 * failures.current));
      else setStatus('error');
      return;
    }
    setStatus('error');
  });

  useEffect(() => {
    let cancelled = false;
    enabledRef.current = enabled;
    if (!enabled) {
      if (restartTimer.current) clearTimeout(restartTimer.current);
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        /* no estaba escuchando */
      }
      return;
    }
    (async () => {
      try {
        if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) {
          setStatus('unavailable');
          return;
        }
        const perm = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
        if (cancelled) return;
        if (!perm.granted) {
          setStatus('denied');
          return;
        }
        debouncer.current.reset();
        startRecognition();
      } catch {
        if (!cancelled) setStatus('unavailable');
      }
    })();
    return () => {
      cancelled = true;
      if (restartTimer.current) clearTimeout(restartTimer.current);
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        /* nada */
      }
    };
  }, [enabled, startRecognition]);

  return { status: enabled ? status : ('off' as VoiceStatus), lastHeard };
}

export const voiceStatusText: Record<VoiceStatus, string> = {
  off: 'Comandos de voz apagados',
  starting: 'Activando micrófono…',
  listening: 'Escuchando: "Dale play", "Detente", "Stop"',
  unavailable: 'El reconocimiento de voz no está disponible en este teléfono',
  denied: 'Sin permiso de micrófono. Actívalo en Ajustes del teléfono',
  error: 'El micrófono dejó de responder. Toca el icono para reintentar',
};
