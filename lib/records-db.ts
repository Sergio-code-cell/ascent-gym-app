import { marcasDeHistorial, type Marcas } from './records';
import { supabase } from './supabase';

const POR_PAGINA = 1000; // Supabase devuelve como mucho 1.000 filas de golpe

// Todas las series válidas de un ejercicio (de tu cuenta), para reconstruir sus marcas.
// Se pide por ejercicios de entreno y se filtra el dueño con un solo nivel de anidado,
// igual que hace la columna "Anterior" (lib/anterior.ts).
async function seriesDelEjercicio(usuario: string, exerciseId: string) {
  const series: { id: string; peso: number; reps: number }[] = [];
  for (let desde = 0; ; desde += POR_PAGINA) {
    const { data, error } = await supabase
      .from('workout_exercises')
      .select('id, workouts!inner(owner_id), workout_sets(id, peso_kg, reps, tipo_serie, completada)')
      .eq('exercise_id', exerciseId)
      .eq('workouts.owner_id', usuario)
      .order('id')
      .range(desde, desde + POR_PAGINA - 1);
    if (error) throw error;
    for (const fila of data) {
      for (const s of fila.workout_sets as any[]) {
        if (s.completada && s.tipo_serie !== 'calentamiento') {
          series.push({ id: s.id, peso: Number(s.peso_kg ?? 0), reps: Number(s.reps ?? 0) });
        }
      }
    }
    if (data.length < POR_PAGINA) break;
  }
  return series;
}

function filaAMarcas(f: any): Marcas {
  const numero = (n: unknown) => (n == null ? null : Number(n));
  return {
    mejor_peso: numero(f.mejor_peso),
    mejor_peso_set_id: f.mejor_peso_set_id ?? null,
    mejor_volumen_serie: numero(f.mejor_volumen_serie),
    mejor_volumen_set_id: f.mejor_volumen_set_id ?? null,
    mejor_1rm_estimado: numero(f.mejor_1rm_estimado),
  };
}

// Las marcas de cada ejercicio ANTES del entreno que se va a guardar.
// Si un ejercicio no tiene marcas guardadas (entrenos hechos antes de existir los récords,
// o tras borrar un entreno) se reconstruyen con su historial y se guardan.
export async function cargarMarcas(usuario: string, ids: string[]) {
  const marcas = new Map<string, Marcas>();
  if (ids.length === 0) return marcas;

  const { data, error } = await supabase
    .from('personal_records')
    .select('exercise_id, mejor_peso, mejor_peso_set_id, mejor_volumen_serie, mejor_volumen_set_id, mejor_1rm_estimado')
    .eq('owner_id', usuario)
    .in('exercise_id', ids);
  if (error) throw error;
  for (const f of data) marcas.set(f.exercise_id, filaAMarcas(f));

  const faltan = ids.filter((id) => !marcas.has(id));
  const reconstruidas = await Promise.all(
    faltan.map(async (id) => [id, marcasDeHistorial(await seriesDelEjercicio(usuario, id))] as const)
  );
  const filas = [];
  for (const [id, m] of reconstruidas) {
    if (!m) continue;
    marcas.set(id, m);
    filas.push({ owner_id: usuario, exercise_id: id, ...m });
  }
  if (filas.length > 0) {
    const { error: errorGuardar } = await supabase.from('personal_records').upsert(filas);
    if (errorGuardar) throw errorGuardar;
  }
  return marcas;
}

export async function guardarMarcas(usuario: string, filas: ({ exercise_id: string } & Marcas)[]) {
  if (filas.length === 0) return;
  const { error } = await supabase
    .from('personal_records')
    .upsert(filas.map((f) => ({ owner_id: usuario, ...f })));
  if (error) throw error;
}

// Al borrar un entreno las marcas pueden quedarse altas. Se borran para que se reconstruyan
// con el historial que queda la próxima vez que se necesiten.
export async function invalidarMarcas(usuario: string, ids: string[]) {
  if (ids.length === 0) return;
  const { error } = await supabase.from('personal_records').delete().eq('owner_id', usuario).in('exercise_id', ids);
  if (error) throw error;
}
