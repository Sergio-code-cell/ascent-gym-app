import { invalidarAnterior } from './anterior';
import { resumen, type EjercicioEntreno } from './entreno';
import { limpiarEdicion } from './edicion-conv';
import { filaEjercicio, filaSerie } from './filas-entreno';
import { invalidarMarcas, recalcularSinFallar } from './records-db';
import { supabase } from './supabase';
import { marcarCambioHistorial } from './version-historial';

// Guarda los cambios de un entreno ya terminado: nombre, notas, fecha, duración, ejercicios y series.
// Si cambia la fecha, los récords se repasan con el nuevo orden. Devuelve false si los cambios se guardaron
// pero no se pudieron recalcular los récords.
//
// Orden seguro: primero se escriben los ejercicios nuevos, después se borran los viejos.
// Si algo falla por el camino se quitan los nuevos y el entreno queda como estaba.
export async function actualizarEntreno(
  id: string,
  datos: { nombre: string; notas: string; inicio: string; fin: string; ejercicios: EjercicioEntreno[] }
) {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) throw new Error('No has iniciado sesión.');

  const ejercicios = limpiarEdicion(datos.ejercicios);
  if (ejercicios.length === 0) throw new Error('Añade al menos una serie con datos.');

  const { data: antes, error: errorAntes } = await supabase
    .from('workouts')
    .select('nombre, notas, inicio, fin, volumen_total, workout_exercises(id, exercise_id)')
    .eq('id', id)
    .single();
  if (errorAntes) throw errorAntes;
  const viejos = antes.workout_exercises as { id: string; exercise_id: string }[];

  let nuevos: string[] = [];
  try {
    const filas = await supabase
      .from('workout_exercises')
      .insert(ejercicios.map((e, orden) => ({ workout_id: id, ...filaEjercicio(e, orden) })))
      .select('id, orden');
    if (filas.error) throw filas.error;
    nuevos = filas.data.map((f) => f.id as string);

    const ids = new Map(filas.data.map((f) => [f.orden, f.id]));
    const series = ejercicios.flatMap((e, i) =>
      // Las medallas se ponen después, al repasar el historial.
      e.series.map((s, orden) => ({ workout_exercise_id: ids.get(i), ...filaSerie(e, s, orden), es_pr: false, es_rec: false }))
    );
    const guardadas = await supabase.from('workout_sets').insert(series);
    if (guardadas.error) throw guardadas.error;

    const { error: errorEntreno } = await supabase
      .from('workouts')
      .update({
        nombre: datos.nombre,
        notas: datos.notas || null,
        inicio: datos.inicio,
        fin: datos.fin,
        volumen_total: resumen({ inicio: 0, ejercicios }).tonelaje,
      })
      .eq('id', id);
    if (errorEntreno) throw errorEntreno;

    // Las marcas apuntan a series que van a desaparecer: se borran y se reconstruyen después.
    await invalidarMarcas(usuario, [...new Set([...viejos.map((v) => v.exercise_id), ...ejercicios.map((e) => e.exercise_id)])]);

    if (viejos.length > 0) {
      const { error: errorBorrar } = await supabase
        .from('workout_exercises')
        .delete()
        .in('id', viejos.map((v) => v.id));
      if (errorBorrar) throw errorBorrar;
    }
  } catch (e) {
    if (nuevos.length > 0) await supabase.from('workout_exercises').delete().in('id', nuevos);
    await supabase
      .from('workouts')
      .update({ nombre: antes.nombre, notas: antes.notas, inicio: antes.inicio, fin: antes.fin, volumen_total: antes.volumen_total })
      .eq('id', id);
    throw e;
  }

  invalidarAnterior(); // la columna "Anterior" debe mostrar los datos ya corregidos
  const afectados = [...new Set([...viejos.map((v) => v.exercise_id), ...ejercicios.map((e) => e.exercise_id)])];
  const alDia = await recalcularSinFallar(usuario, afectados, [id]);
  marcarCambioHistorial();
  return alDia;
}
