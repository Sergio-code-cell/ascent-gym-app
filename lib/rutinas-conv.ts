// Conversiones entre rutinas (como están en la base de datos) y ejercicios de un entreno.
// Lógica pura, sin pantallas ni base de datos.
import type { EjercicioEntreno, Serie } from './entreno';
import type { TipoEjercicio } from './ejercicios';
import type { EntrenoGuardado } from './historial';
import type { Lado, TipoSerie } from './tipos-serie';
import { aNumeroONulo, descansoPorDefecto, nuevaClave, nuevaSerie } from './util-entreno';

// La tabla routine_sets solo tiene reps_objetivo y peso_objetivo. Para no tocar la base de datos,
// los ejercicios de tiempo y de distancia guardan sus objetivos en esos mismos campos:
//   peso_reps         → peso_objetivo = kg,      reps_objetivo = repeticiones
//   reps              →                          reps_objetivo = repeticiones
//   tiempo            →                          reps_objetivo = segundos
//   distancia_tiempo  → peso_objetivo = metros,  reps_objetivo = segundos

export type SerieRutinaDB = {
  orden: number;
  tipo_serie: TipoSerie;
  lado?: Lado | null;
  reps_objetivo: number | null;
  peso_objetivo: number | null;
};

export type EjercicioRutinaDB = {
  id: string;
  orden: number;
  exercise_id: string;
  descanso_segundos: number;
  notas: string | null;
  superserie: number | null;
  // equipamiento no viene en las rutinas de un amigo (solo se miran, no se entrenan)
  exercises: { nombre: string; imagen_url: string | null; tipo: TipoEjercicio; equipamiento?: string | null } | null;
  routine_sets: SerieRutinaDB[];
};

export type RutinaDB = {
  id: string;
  nombre: string;
  notas: string | null;
  folder_id: string | null;
  orden: number;
  dias_semana: number[]; // 1 = lunes ... 7 = domingo; vacía = sin día
  routine_exercises: EjercicioRutinaDB[];
};

// Fila lista para insertar en routine_exercises, con sus series.
export type FilaEjercicioRutina = {
  exercise_id: string;
  orden: number;
  descanso_segundos: number;
  notas: string | null;
  superserie: number | null;
  series: { orden: number; tipo_serie: TipoSerie; lado: Lado | null; reps_objetivo: number | null; peso_objetivo: number | null }[];
};

const texto = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','));

function serieDesdeObjetivo(tipo: TipoEjercicio, s: SerieRutinaDB): Serie {
  const base = { ...nuevaSerie(), tipo: s.tipo_serie, lado: s.lado ?? null };
  const reps = texto(s.reps_objetivo);
  const otro = texto(s.peso_objetivo);
  switch (tipo) {
    case 'peso_reps':
      return { ...base, peso: otro, reps };
    case 'reps':
      return { ...base, reps };
    case 'tiempo':
      return { ...base, duracion: reps };
    case 'distancia_tiempo':
      return { ...base, duracion: reps, distancia: otro };
  }
}

// De una rutina guardada a los ejercicios que se muestran al entrenar o al editarla.
export function rutinaAEjercicios(rutina: RutinaDB): EjercicioEntreno[] {
  return [...rutina.routine_exercises]
    .sort((a, b) => a.orden - b.orden)
    .map((e) => {
      const tipo = e.exercises?.tipo ?? 'peso_reps';
      const series = [...e.routine_sets].sort((a, b) => a.orden - b.orden).map((s) => serieDesdeObjetivo(tipo, s));
      return {
        clave: nuevaClave(),
        exercise_id: e.exercise_id,
        nombre: e.exercises?.nombre ?? 'Ejercicio',
        imagen_url: e.exercises?.imagen_url ?? null,
        tipo,
        equipamiento: e.exercises?.equipamiento ?? null,
        series: series.length > 0 ? series : [nuevaSerie()], // un ejercicio sin series no se puede rellenar
        descanso: e.descanso_segundos,
        notas: e.notas ?? undefined,
        superserie: e.superserie,
      };
    });
}

function objetivo(tipo: TipoEjercicio, s: Serie) {
  const entero = (t: string) => {
    const n = aNumeroONulo(t);
    return n == null ? null : Math.round(n);
  };
  switch (tipo) {
    case 'peso_reps':
      return { reps_objetivo: entero(s.reps), peso_objetivo: aNumeroONulo(s.peso) };
    case 'reps':
      return { reps_objetivo: entero(s.reps), peso_objetivo: null };
    case 'tiempo':
      return { reps_objetivo: entero(s.duracion), peso_objetivo: null };
    case 'distancia_tiempo':
      return { reps_objetivo: entero(s.duracion), peso_objetivo: aNumeroONulo(s.distancia) };
  }
}

// De los ejercicios que se están editando a las filas que se guardan.
export function ejerciciosAFilas(ejercicios: EjercicioEntreno[]): FilaEjercicioRutina[] {
  return ejercicios.map((e, orden) => ({
    exercise_id: e.exercise_id,
    orden,
    descanso_segundos: Math.max(0, Math.round(e.descanso ?? descansoPorDefecto())),
    notas: e.notas?.trim() ? e.notas.trim() : null,
    superserie: e.superserie ?? null,
    series: e.series.map((s, i) => ({ orden: i, tipo_serie: s.tipo, lado: s.lado ?? null, ...objetivo(e.tipo, s) })),
  }));
}

// De un entreno ya guardado a los ejercicios de una rutina nueva ("guardar entreno como rutina").
export function guardadoAEjercicios(entreno: EntrenoGuardado): EjercicioEntreno[] {
  return [...entreno.workout_exercises]
    .sort((a, b) => a.orden - b.orden)
    .map((e) => {
      const tipo = e.exercises?.tipo ?? 'peso_reps';
      const series = [...e.workout_sets]
        .sort((a, b) => a.orden - b.orden)
        .map<Serie>((s) => ({
          ...nuevaSerie(),
          tipo: s.tipo_serie,
          lado: s.lado ?? null,
          peso: tipo === 'peso_reps' ? texto(s.peso_kg) : '',
          reps: tipo === 'peso_reps' || tipo === 'reps' ? texto(s.reps) : '',
          duracion: tipo === 'tiempo' || tipo === 'distancia_tiempo' ? texto(s.duracion_s) : '',
          distancia: tipo === 'distancia_tiempo' ? texto(s.distancia_m) : '',
        }));
      return {
        clave: nuevaClave(),
        exercise_id: e.exercise_id,
        nombre: e.exercises?.nombre ?? 'Ejercicio',
        imagen_url: e.exercises?.imagen_url ?? null,
        tipo,
        equipamiento: e.exercises?.equipamiento ?? null,
        series: series.length > 0 ? series : [nuevaSerie()],
        notas: e.notas ?? undefined,
        superserie: e.superserie,
      };
    });
}

// Línea corta para la tarjeta de una rutina: "3 × Press banca".
export function resumenEjercicios(rutina: RutinaDB) {
  return [...rutina.routine_exercises]
    .sort((a, b) => a.orden - b.orden)
    .map((e) => ({
      id: e.id,
      nombre: e.exercises?.nombre ?? 'Ejercicio',
      imagen_url: e.exercises?.imagen_url ?? null,
      series: e.routine_sets.length,
    }));
}
