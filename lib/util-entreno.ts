// Utilidades del entreno sin dependencias de pantalla ni de base de datos
// (así también las usan las conversiones de rutinas y se pueden probar aparte).
import type { Serie } from './entreno';

export const DESCANSO_POR_DEFECTO = 90;

export function minutos(segundos: number) {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}

export function aNumero(texto: string) {
  const n = Number(texto.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Para los campos que no aplican a un tipo de ejercicio: null en vez de 0.
export function aNumeroONulo(texto: string) {
  const n = aNumero(texto);
  return n > 0 ? n : null;
}

export const nuevaClave = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Una serie nueva copia el peso y las reps de la anterior.
export const nuevaSerie = (anterior?: Serie): Serie => ({
  clave: nuevaClave(),
  peso: anterior?.peso ?? '',
  reps: anterior?.reps ?? '',
  duracion: anterior?.duracion ?? '',
  distancia: anterior?.distancia ?? '',
  hecha: false,
  tipo: 'normal',
});
