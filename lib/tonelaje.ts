// El tonelaje de un entreno (series × repeticiones × peso) repartido por grupo muscular y, dentro, por ejercicio.
// Lógica pura, sin pantallas ni base de datos.
import type { EjercicioEntreno } from './entreno';
import { musculoUnificado, type Grupo } from './musculos';
import { aNumero } from './util-entreno';

export type TonelajeEjercicio = { exercise_id: string; nombre: string; kg: number; series: number; reps: number };
export type TonelajeGrupo = { grupo: Grupo | 'Otros'; kg: number; ejercicios: TonelajeEjercicio[] };

// Cuenta lo mismo que el total de la cabecera (resumen() en entreno.tsx): las series marcadas de peso y reps.
// Cada ejercicio va entero al grupo de su músculo principal, así los grupos suman justo el total.
// "musculos" dice el músculo principal de cada ejercicio; si falta alguno, va a "Otros".
export function desglosarTonelaje(ejercicios: EjercicioEntreno[], musculos: ReadonlyMap<string, string>): TonelajeGrupo[] {
  const grupos = new Map<TonelajeGrupo['grupo'], Map<string, TonelajeEjercicio>>();
  for (const e of ejercicios) {
    if (e.tipo !== 'peso_reps') continue;
    const conPeso = e.series.filter((s) => s.hecha && aNumero(s.peso) * aNumero(s.reps) > 0);
    if (conPeso.length === 0) continue;

    const grupo = musculoUnificado(musculos.get(e.exercise_id) ?? '').grupo ?? 'Otros';
    const delGrupo = grupos.get(grupo) ?? new Map<string, TonelajeEjercicio>();
    grupos.set(grupo, delGrupo);
    // El mismo ejercicio puede estar dos veces en el entreno: se junta.
    const dato = delGrupo.get(e.exercise_id) ?? { exercise_id: e.exercise_id, nombre: e.nombre, kg: 0, series: 0, reps: 0 };
    delGrupo.set(e.exercise_id, dato);
    for (const s of conPeso) {
      dato.kg += aNumero(s.peso) * aNumero(s.reps);
      dato.series += 1;
      dato.reps += aNumero(s.reps);
    }
  }
  // De más a menos kilos.
  return [...grupos]
    .map(([grupo, mapa]) => {
      const lista = [...mapa.values()].sort((a, b) => b.kg - a.kg);
      return { grupo, kg: lista.reduce((n, e) => n + e.kg, 0), ejercicios: lista };
    })
    .sort((a, b) => b.kg - a.kg);
}
