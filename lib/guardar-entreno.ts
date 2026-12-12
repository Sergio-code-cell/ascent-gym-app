import { aNumero, resumen, type EntrenoActivo } from './entreno';
import { supabase } from './supabase';

// Solo se guardan las series marcadas, y los ejercicios que tengan alguna.
export function ejerciciosHechos(entreno: EntrenoActivo) {
  return entreno.ejercicios
    .map((e) => ({ ...e, series: e.series.filter((s) => s.hecha) }))
    .filter((e) => e.series.length > 0);
}

export async function guardarEntreno(entreno: EntrenoActivo, nombre: string, notas: string) {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) throw new Error('No has iniciado sesión.');

  const ejercicios = ejerciciosHechos(entreno);
  const { data: creado, error } = await supabase
    .from('workouts')
    .insert({
      owner_id: usuario,
      nombre,
      notas: notas || null,
      inicio: new Date(entreno.inicio).toISOString(),
      fin: new Date(Math.max(Date.now(), entreno.inicio)).toISOString(),
      volumen_total: resumen(entreno).volumen,
    })
    .select('id')
    .single();
  if (error) throw error;

  try {
    const filas = await supabase
      .from('workout_exercises')
      .insert(
        ejercicios.map((e, orden) => ({
          workout_id: creado.id,
          exercise_id: e.exercise_id,
          orden,
          notas: e.notas || null,
          superserie: e.superserie ?? null,
        }))
      )
      .select('id, orden');
    if (filas.error) throw filas.error;

    const ids = new Map(filas.data.map((f) => [f.orden, f.id]));
    const series = ejercicios.flatMap((e, i) =>
      e.series.map((s, orden) => ({
        workout_exercise_id: ids.get(i),
        orden,
        peso_kg: aNumero(s.peso),
        reps: aNumero(s.reps),
        tipo_serie: s.tipo,
        completada: true,
      }))
    );
    const resultado = await supabase.from('workout_sets').insert(series);
    if (resultado.error) throw resultado.error;
  } catch (e) {
    // Si algo falla a medias, se borra el entreno para no dejarlo incompleto.
    await supabase.from('workouts').delete().eq('id', creado.id);
    throw e;
  }
}
