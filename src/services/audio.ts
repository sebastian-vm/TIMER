import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

let short: AudioPlayer | null = null;
let long: AudioPlayer | null = null;
let ready = false;

export async function initAudio() {
  if (ready) return;
  try {
    // "duckOthers": baja el volumen de tu música mientras suena el aviso, sin detenerla.
    await setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: true });
  } catch {
    /* algunas plataformas no soportan todas las opciones */
  }
  short = createAudioPlayer(require('../../assets/sounds/beep-short.wav'));
  long = createAudioPlayer(require('../../assets/sounds/beep-long.wav'));
  ready = true;
}

function play(p: AudioPlayer | null) {
  if (!p) return;
  try {
    p.seekTo(0);
    p.play();
  } catch {
    /* no interrumpir el entrenamiento por un sonido */
  }
}

export const beepShort = () => play(short);
export const beepLong = () => play(long);
