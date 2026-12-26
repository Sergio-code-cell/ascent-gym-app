// Utilidades del entreno sin dependencias de pantalla ni de base de datos
// (así también las usan las conversiones de rutinas y se pueden probar aparte).
import type { TipoEjercicio } from './ejercicios';
import type { Serie } from './entreno';

export const DESCANSO_POR_DEFECTO = 90;

// El descanso que se pone a un ejercicio nuevo. Lo cambia el usuario en Ajustes (lo fija lib/ajustes.ts).
let descansoActual = DESCANSO_POR_DEFECTO;
export const descansoPorDefecto = () => descansoActual;
export function fijarDescansoPorDefecto(segundos: number) {
  descansoActual = segundos;
}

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

// Ejercicios que se hacen con el propio cuerpo (dominadas, abdominales...): no hace falta poner peso.
// Si se usa lastre se puede añadir, pero no se pide. Los "asistidos" del catálogo son casi todos
// estiramientos y abdominales con ayuda de otra persona, así que tampoco llevan peso.
export function esCorporal(equipamiento: string | null | undefined) {
  const e = (equipamiento ?? '').trim().toLowerCase();
  return e === 'peso corporal' || e === 'asistido';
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

// ¿Falta algún dato para poder dar la serie por hecha?, según el tipo de ejercicio.
export function faltaAlgo(tipo: TipoEjercicio, serie: Serie) {
  if (tipo === 'tiempo') return !aNumero(serie.duracion);
  if (tipo === 'distancia_tiempo') return !aNumero(serie.duracion) || !aNumero(serie.distancia);
  return !aNumero(serie.reps);
}
