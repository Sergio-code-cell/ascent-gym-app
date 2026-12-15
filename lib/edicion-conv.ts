// Conversiones para editar un entreno ya guardado. Lógica pura, sin pantallas ni base de datos.
import type { EjercicioEntreno } from './entreno';
import type { EntrenoGuardado } from './historial';
import { guardadoAEjercicios } from './rutinas-conv';
import { faltaAlgo } from './util-entreno';

// Un entreno guardado, listo para editarse: todas sus series cuentan como hechas.
export function guardadoAEdicion(entreno: EntrenoGuardado): EjercicioEntreno[] {
  return guardadoAEjercicios(entreno).map((e) => ({
    ...e,
    series: e.series.map((s) => ({ ...s, hecha: true })),
  }));
}

// Antes de guardar los cambios se quitan las series a las que les falta algún dato
// (por ejemplo una serie nueva que se dejó vacía) y los ejercicios que se quedan sin series.
export function limpiarEdicion(ejercicios: EjercicioEntreno[]): EjercicioEntreno[] {
  return ejercicios
    .map((e) => ({ ...e, series: e.series.filter((s) => !faltaAlgo(e.tipo, s)).map((s) => ({ ...s, hecha: true })) }))
    .filter((e) => e.series.length > 0);
}
