import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

let reproductor: AudioPlayer | null = null;

// Pitido corto de fin de descanso. Se prepara la primera vez que suena y se reutiliza.
export function sonarFinDescanso() {
  try {
    if (!reproductor) {
      // Respeta el interruptor de silencio del móvil y se mezcla con tu música (Spotify, etc.) sin pararla.
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
      reproductor = createAudioPlayer(require('@/assets/fin-descanso.wav'));
    }
    reproductor.seekTo(0).catch(() => {});
    reproductor.play();
  } catch {
    // si el sonido falla, el aviso por vibración sigue funcionando
  }
}
