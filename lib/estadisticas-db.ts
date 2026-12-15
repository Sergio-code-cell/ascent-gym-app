import type { EntrenoEst, SesionEjercicio } from './estadisticas';
import { supabase } from './supabase';

const POR_PAGINA = 1000; // Supabase devuelve como mucho 1.000 filas de golpe

// Supabase a veces devuelve un registro enlazado como objeto y otras como lista de uno.
const uno = <T>(valor: T | T[] | null | undefined): T | null => (Array.isArray(valor) ? valor[0] ?? null : valor ?? null);

// Tus entrenos terminados que empezaron entre "desde" (incluido) y "hasta" (no incluido),
// con las series de cada ejercicio y los músculos del ejercicio (principal y secundarios).
// No hace falta filtrar por usuario: la base de datos solo deja ver los tuyos.
export async function cargarEntrenosEst(desde: Date, hasta: Date): Promise<EntrenoEst[]> {
  const entrenos: EntrenoEst[] = [];
  for (let primero = 0; ; primero += POR_PAGINA) {
    const { data, error } = await supabase
      .from('workouts')
      .select(
        'id, inicio, fin, num_records, workout_exercises(exercises(musculo_principal, musculos_secundarios, tipo), workout_sets(peso_kg, reps, tipo_serie, completada))'
      )
      .not('fin', 'is', null)
      .gte('inicio', desde.toISOString())
      .lt('inicio', hasta.toISOString())
      .order('inicio')
      .order('id')
      .range(primero, primero + POR_PAGINA - 1);
    if (error) throw error;

    for (const w of data as any[]) {
      entrenos.push({
        id: w.id,
        inicio: w.inicio,
        fin: w.fin,
        num_records: w.num_records ?? 0,
        ejercicios: (w.workout_exercises as any[]).map((e) => {
          const ejercicio = uno<any>(e.exercises);
          return {
            musculo: ejercicio?.musculo_principal ?? null,
            secundarios: (ejercicio?.musculos_secundarios as string[] | null) ?? [],
            tipo: ejercicio?.tipo ?? 'peso_reps',
            series: (e.workout_sets as any[]).map((s) => ({
              peso_kg: s.peso_kg == null ? null : Number(s.peso_kg),
              reps: s.reps,
              tipo_serie: s.tipo_serie,
              completada: !!s.completada,
            })),
          };
        }),
      });
    }
    if (data.length < POR_PAGINA) break;
  }
  return entrenos;
}

// Cuándo empezó tu primer entreno terminado (para el rango "Todo"). null si aún no tienes ninguno.
export async function primerEntreno(): Promise<Date | null> {
  const { data, error } = await supabase.from('workouts').select('inicio').not('fin', 'is', null).order('inicio').limit(1);
  if (error) throw error;
  return data && data.length > 0 ? new Date(data[0].inicio) : null;
}

// Todas las veces que has hecho un ejercicio, con sus series (para la gráfica de progreso).
export async function cargarHistorialEjercicio(exerciseId: string): Promise<SesionEjercicio[]> {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) return [];

  const sesiones: SesionEjercicio[] = [];
  for (let primero = 0; ; primero += POR_PAGINA) {
    // Mismo patrón de consulta que la columna "Anterior" (lib/anterior.ts): un solo nivel de filtro.
    const { data, error } = await supabase
      .from('workout_exercises')
      .select('id, workouts!inner(inicio, owner_id), workout_sets(peso_kg, reps, duracion_s, distancia_m, tipo_serie, completada)')
      .eq('exercise_id', exerciseId)
      .eq('workouts.owner_id', usuario)
      .order('id')
      .range(primero, primero + POR_PAGINA - 1);
    if (error) throw error;

    for (const fila of data as any[]) {
      const entreno = uno<any>(fila.workouts);
      if (!entreno) continue;
      sesiones.push({
        inicio: entreno.inicio,
        series: (fila.workout_sets as any[]).map((s) => ({
          peso_kg: s.peso_kg == null ? null : Number(s.peso_kg),
          reps: s.reps,
          duracion_s: s.duracion_s,
          distancia_m: s.distancia_m == null ? null : Number(s.distancia_m),
          tipo_serie: s.tipo_serie,
          completada: !!s.completada,
        })),
      });
    }
    if (data.length < POR_PAGINA) break;
  }
  return sesiones;
}
