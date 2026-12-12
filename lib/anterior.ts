import { textoSerie, type SerieGuardada } from './historial';
import { supabase } from './supabase';

// La última vez que se hizo cada ejercicio, para mostrarla como referencia al entrenar.
// Se guarda en memoria mientras la app está abierta; una consulta por ejercicio como mucho.
const cache = new Map<string, Promise<SerieGuardada[]>>();

async function buscar(exerciseId: string): Promise<SerieGuardada[]> {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) return [];

  const { data, error } = await supabase
    .from('workout_exercises')
    .select('workout_sets(orden, peso_kg, reps, duracion_s, distancia_m, tipo_serie), workouts!inner(owner_id, inicio)')
    .eq('exercise_id', exerciseId)
    .eq('workouts.owner_id', usuario)
    .order('inicio', { foreignTable: 'workouts', ascending: false })
    .limit(1);
  if (error || !data?.length) return [];

  return (data[0].workout_sets as SerieGuardada[]).sort((a, b) => a.orden - b.orden);
}

// Se llama al guardar un entreno, para que el siguiente ya cuente con él como "anterior".
export function invalidarAnterior() {
  cache.clear();
}

export function anteriorDe(exerciseId: string) {
  let promesa = cache.get(exerciseId);
  if (!promesa) {
    promesa = buscar(exerciseId);
    cache.set(exerciseId, promesa);
  }
  return promesa;
}

export { textoSerie };
