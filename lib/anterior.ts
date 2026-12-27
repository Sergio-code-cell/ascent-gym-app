import type { SerieGuardada } from './historial';
import { supabase } from './supabase';

// La última vez que se hizo cada ejercicio, para mostrarla como referencia al entrenar
// y para sugerir cuándo subir el peso.
// Se guarda en memoria mientras la app está abierta; una consulta por ejercicio como mucho.
export type UltimaSesion = { inicio: string | null; series: SerieGuardada[] };

const cache = new Map<string, Promise<UltimaSesion>>();
const VACIA: UltimaSesion = { inicio: null, series: [] };

const CAMPOS_SERIE = 'orden, peso_kg, reps, duracion_s, distancia_m, tipo_serie, lado';

// Los números llegan a veces como texto ("60.00"): se convierten aquí para que las cuentas funcionen.
const numero = (v: unknown) => (v === null || v === undefined ? null : Number(v));

const ordenar = (series: SerieGuardada[]): SerieGuardada[] =>
  [...series]
    .sort((a, b) => a.orden - b.orden)
    .map((s) => ({ ...s, peso_kg: numero(s.peso_kg), distancia_m: numero(s.distancia_m) }));

async function buscar(exerciseId: string): Promise<UltimaSesion> {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) return VACIA;

  // Se pide desde "workouts" para poder ordenar por fecha y quedarse con el entreno más reciente
  // que incluye este ejercicio (ordenar las filas anidadas no ordenaría los entrenos).
  const { data, error } = await supabase
    .from('workouts')
    .select(`inicio, workout_exercises!inner(exercise_id, workout_sets(${CAMPOS_SERIE}))`)
    .eq('owner_id', usuario)
    .eq('workout_exercises.exercise_id', exerciseId)
    .not('fin', 'is', null)
    .order('inicio', { ascending: false })
    .limit(1);
  if (error) return buscarConPlanB(usuario, exerciseId);
  if (!data?.length) return VACIA;

  const entreno = data[0] as any;
  const bloque = (entreno.workout_exercises as any[])?.[0];
  if (!bloque) return VACIA;
  return { inicio: entreno.inicio ?? null, series: ordenar(bloque.workout_sets as SerieGuardada[]) };
}

// Si la consulta de arriba fallara por cualquier motivo, se usa la de antes: pide todas las veces
// que hiciste el ejercicio y se queda con la más reciente.
async function buscarConPlanB(usuario: string, exerciseId: string): Promise<UltimaSesion> {
  const { data, error } = await supabase
    .from('workout_exercises')
    .select(`workout_sets(${CAMPOS_SERIE}), workouts!inner(owner_id, inicio)`)
    .eq('exercise_id', exerciseId)
    .eq('workouts.owner_id', usuario);
  if (error || !data?.length) return VACIA;

  const inicioDe = (fila: any): string => (Array.isArray(fila.workouts) ? fila.workouts[0]?.inicio : fila.workouts?.inicio) ?? '';
  const reciente = [...(data as any[])].sort((a, b) => (inicioDe(a) < inicioDe(b) ? 1 : inicioDe(a) > inicioDe(b) ? -1 : 0))[0];
  return { inicio: inicioDe(reciente) || null, series: ordenar(reciente.workout_sets as SerieGuardada[]) };
}

// Se llama al guardar un entreno, para que el siguiente ya cuente con él como "anterior".
export function invalidarAnterior() {
  cache.clear();
}

export function ultimaSesionDe(exerciseId: string) {
  let promesa = cache.get(exerciseId);
  if (!promesa) {
    promesa = buscar(exerciseId);
    cache.set(exerciseId, promesa);
  }
  return promesa;
}

export function anteriorDe(exerciseId: string) {
  return ultimaSesionDe(exerciseId).then((u) => u.series);
}
