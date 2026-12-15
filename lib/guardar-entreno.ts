import { invalidarAnterior } from './anterior';
import { aNumero, aNumeroONulo, resumen, type EntrenoActivo } from './entreno';
import { calcularRecords, type EjercicioParaRecords, type Origen } from './records';
import { cargarMarcas, guardarMarcas } from './records-db';
import { supabase } from './supabase';

// Solo se guardan las series marcadas, y los ejercicios que tengan alguna.
export function ejerciciosHechos(entreno: EntrenoActivo) {
  return entreno.ejercicios
    .map((e) => ({ ...e, series: e.series.filter((s) => s.hecha) }))
    .filter((e) => e.series.length > 0);
}

// Guarda el entreno en la nube, marca sus récords y devuelve su id.
export async function guardarEntreno(entreno: EntrenoActivo, nombre: string, notas: string) {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) throw new Error('No has iniciado sesión.');

  const ejercicios = ejerciciosHechos(entreno);

  // Los récords se miran ANTES de guardar, para no compararse consigo mismo.
  const paraRecords: EjercicioParaRecords[] = ejercicios.map((e) => ({
    exercise_id: e.exercise_id,
    conPeso: e.tipo === 'peso_reps',
    series: e.series.map((s) => ({ peso: aNumero(s.peso), reps: aNumero(s.reps), tipo: s.tipo })),
  }));
  const idsConPeso = [...new Set(paraRecords.filter((e) => e.conPeso).map((e) => e.exercise_id))];
  const previos = await cargarMarcas(usuario, idsConPeso);
  const records = calcularRecords(paraRecords, previos);

  const { data: creado, error } = await supabase
    .from('workouts')
    .insert({
      owner_id: usuario,
      nombre,
      notas: notas || null,
      inicio: new Date(entreno.inicio).toISOString(),
      fin: new Date(Math.max(Date.now(), entreno.inicio)).toISOString(),
      volumen_total: resumen(entreno).volumen,
      num_records: records.totalPr + records.totalRec,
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
        peso_kg: e.tipo === 'peso_reps' ? aNumeroONulo(s.peso) : null,
        reps: e.tipo === 'peso_reps' || e.tipo === 'reps' ? aNumeroONulo(s.reps) : null,
        duracion_s: e.tipo === 'tiempo' || e.tipo === 'distancia_tiempo' ? aNumeroONulo(s.duracion) : null,
        distancia_m: e.tipo === 'distancia_tiempo' ? aNumeroONulo(s.distancia) : null,
        tipo_serie: s.tipo,
        completada: true,
        es_pr: records.medallas[i][orden].es_pr,
        es_rec: records.medallas[i][orden].es_rec,
      }))
    );
    const guardadas = await supabase.from('workout_sets').insert(series).select('id, workout_exercise_id, orden');
    if (guardadas.error) throw guardadas.error;

    // Con los ids de las series ya se pueden apuntar las nuevas marcas.
    const idSerie = new Map(guardadas.data.map((f) => [`${f.workout_exercise_id}:${f.orden}`, f.id as string]));
    const idDe = (origen: Origen | null, anterior: string | null) =>
      origen ? idSerie.get(`${ids.get(origen.bloque)}:${origen.serie}`) ?? null : anterior;
    await guardarMarcas(
      usuario,
      [...records.actualizar].map(([exercise_id, n]) => ({
        exercise_id,
        ...n.marcas,
        mejor_peso_set_id: idDe(n.pesoOrigen, n.marcas.mejor_peso_set_id),
        mejor_volumen_set_id: idDe(n.volumenOrigen, n.marcas.mejor_volumen_set_id),
      }))
    );
    invalidarAnterior();
  } catch (e) {
    // Si algo falla a medias, se borra el entreno para no dejarlo incompleto.
    await supabase.from('workouts').delete().eq('id', creado.id);
    throw e;
  }
  return creado.id as string;
}
