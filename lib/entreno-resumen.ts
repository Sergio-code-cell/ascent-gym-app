// Datos resumidos de un entreno guardado para las tarjetas. Lógica pura.
import type { EntrenoGuardado, SerieGuardada } from './historial';

type Ejercicio = EntrenoGuardado['workout_exercises'][number];

const volumen = (s: SerieGuardada) => (s.peso_kg ?? 0) * (s.reps ?? 0);

// La mejor serie de un ejercicio, sin contar el calentamiento (salvo que solo haya calentamiento).
// Peso y reps: la de más volumen (peso × reps), y sin peso la de más reps; reps: la de más reps; tiempo: la más larga; distancia: la más lejana.
export function mejorSerie(ejercicio: Ejercicio): SerieGuardada | null {
  const todas = ejercicio.workout_sets;
  const validas = todas.filter((s) => s.tipo_serie !== 'calentamiento');
  const lista = validas.length > 0 ? validas : todas;
  const tipo = ejercicio.exercises?.tipo ?? 'peso_reps';

  const valor = (s: SerieGuardada): [number, number, number] => {
    switch (tipo) {
      case 'peso_reps':
        return [volumen(s), s.peso_kg ?? 0, s.reps ?? 0]; // sin peso (dominadas...) deciden las reps
      case 'reps':
        return [s.reps ?? 0, 0, 0];
      case 'tiempo':
        return [s.duracion_s ?? 0, 0, 0];
      case 'distancia_tiempo':
        return [s.distancia_m ?? 0, s.duracion_s ?? 0, 0];
    }
  };

  let mejor: SerieGuardada | null = null;
  for (const s of lista) {
    if (!mejor) {
      mejor = s;
      continue;
    }
    const a = valor(s);
    const b = valor(mejor);
    const i = a.findIndex((n, k) => n !== b[k]); // el primer criterio en el que no empatan
    if (i >= 0 && a[i] > b[i]) mejor = s;
  }
  return mejor;
}

// Cuántas series de cada tipo de récord tiene el entreno.
export function contarMedallas(entreno: EntrenoGuardado) {
  let pr = 0;
  let rec = 0;
  for (const e of entreno.workout_exercises) {
    for (const s of e.workout_sets) {
      if (s.es_pr) pr++;
      if (s.es_rec) rec++;
    }
  }
  return { pr, rec };
}
