// Cómo se convierte un ejercicio y sus series en las filas que se guardan en la base de datos.
// Lo usan tanto "terminar entreno" como "editar entreno", para que guarden exactamente igual.
import type { EjercicioEntreno, Serie } from './entreno';
import { aNumeroONulo } from './util-entreno';

export function filaEjercicio(e: EjercicioEntreno, orden: number) {
  return {
    exercise_id: e.exercise_id,
    orden,
    notas: e.notas || null,
    superserie: e.superserie ?? null,
  };
}

// Solo se rellenan los campos que usa el tipo de ejercicio; el resto queda en null.
export function filaSerie(e: EjercicioEntreno, s: Serie, orden: number) {
  return {
    orden,
    peso_kg: e.tipo === 'peso_reps' ? aNumeroONulo(s.peso) : null,
    reps: e.tipo === 'peso_reps' || e.tipo === 'reps' ? aNumeroONulo(s.reps) : null,
    duracion_s: e.tipo === 'tiempo' || e.tipo === 'distancia_tiempo' ? aNumeroONulo(s.duracion) : null,
    distancia_m: e.tipo === 'distancia_tiempo' ? aNumeroONulo(s.distancia) : null,
    tipo_serie: s.tipo,
    lado: s.lado ?? null,
    completada: true,
  };
}
