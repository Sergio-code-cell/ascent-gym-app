import { marcasDeHistorial, reproducirHistorial, type BloqueGuardado, type Marcas } from './records';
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

// ---------------------------------------------------------------------------------------------
// Recalcular los récords tras editar o borrar un entreno antiguo.
// ---------------------------------------------------------------------------------------------

const POR_LOTE = 100; // ids por petición (van en la dirección de la petición, no pueden ser miles)

function lotes<T>(lista: T[]) {
  const resultado: T[][] = [];
  for (let i = 0; i < lista.length; i += POR_LOTE) resultado.push(lista.slice(i, i + POR_LOTE));
  return resultado;
}

type SerieConMedalla = { id: string; es_pr: boolean; es_rec: boolean; workout_id: string };

// Todos los entrenos (de tu cuenta) en los que sale un ejercicio, con sus series.
async function bloquesDelEjercicio(usuario: string, exerciseId: string) {
  const bloques: BloqueGuardado[] = [];
  const guardadas: SerieConMedalla[] = [];
  for (let desde = 0; ; desde += POR_PAGINA) {
    const { data, error } = await supabase
      .from('workout_exercises')
      .select(
        'id, orden, workouts!inner(id, inicio, owner_id), workout_sets(id, orden, peso_kg, reps, tipo_serie, completada, es_pr, es_rec)'
      )
      .eq('exercise_id', exerciseId)
      .eq('workouts.owner_id', usuario)
      .order('id')
      .range(desde, desde + POR_PAGINA - 1);
    if (error) throw error;
    for (const fila of data as any[]) {
      const entreno = Array.isArray(fila.workouts) ? fila.workouts[0] : fila.workouts;
      const series = (fila.workout_sets as any[]).map((s) => ({
        id: s.id as string,
        orden: s.orden as number,
        peso: Number(s.peso_kg ?? 0),
        reps: Number(s.reps ?? 0),
        tipo: s.tipo_serie,
        completada: !!s.completada,
      }));
      for (const s of fila.workout_sets as any[]) {
        guardadas.push({ id: s.id, es_pr: !!s.es_pr, es_rec: !!s.es_rec, workout_id: entreno.id });
      }
      bloques.push({
        id: fila.id,
        inicio: entreno.inicio,
        orden: fila.orden,
        // Las series sin completar no cuentan para los récords.
        series: series.filter((s) => s.completada).map(({ completada, ...resto }) => resto),
      });
    }
    if (data.length < POR_PAGINA) break;
  }
  return { bloques, guardadas };
}

// Vuelve a repasar el historial de cada ejercicio, de más antiguo a más reciente, y deja bien:
//  - las medallas PR y REC de todas sus series,
//  - el número de récords de cada entreno afectado,
//  - las marcas personales (tabla personal_records).
// "ids" son los ejercicios afectados. "entrenos" son entrenos cuyo número de récords hay que
// recontar aunque sus medallas no cambien (por ejemplo, el que se acaba de editar).
export async function recalcularRecords(usuario: string, ids: string[], entrenos: string[] = []) {
  const unicos = [...new Set(ids)];
  const afectados = new Set(entrenos);

  if (unicos.length > 0) {
    // Solo los ejercicios de peso y reps tienen récords.
    const { data: tipos, error } = await supabase.from('exercises').select('id, tipo').in('id', unicos);
    if (error) throw error;
    const conPeso = tipos.filter((t) => t.tipo === 'peso_reps').map((t) => t.id as string);
    const sinPeso = unicos.filter((id) => !conPeso.includes(id));
    await invalidarMarcas(usuario, sinPeso);

    await Promise.all(
      conPeso.map(async (exerciseId) => {
        const { bloques, guardadas } = await bloquesDelEjercicio(usuario, exerciseId);
        const { medallas, marcas } = reproducirHistorial(exerciseId, bloques);

        // Solo se tocan las series cuya medalla ha cambiado.
        const porCambiar = new Map<string, string[]>();
        for (const s of guardadas) {
          const nueva = medallas.get(s.id) ?? { es_pr: false, es_rec: false };
          if (nueva.es_pr === s.es_pr && nueva.es_rec === s.es_rec) continue;
          const grupo = `${nueva.es_pr}:${nueva.es_rec}`;
          porCambiar.set(grupo, [...(porCambiar.get(grupo) ?? []), s.id]);
          afectados.add(s.workout_id);
        }
        for (const [grupo, series] of porCambiar) {
          const [es_pr, es_rec] = grupo.split(':').map((v) => v === 'true');
          for (const lote of lotes(series)) {
            const { error: errorMedallas } = await supabase.from('workout_sets').update({ es_pr, es_rec }).in('id', lote);
            if (errorMedallas) throw errorMedallas;
          }
        }

        if (marcas) await guardarMarcas(usuario, [{ exercise_id: exerciseId, ...marcas }]);
        else await invalidarMarcas(usuario, [exerciseId]);
      })
    );
  }

  await recontarRecords([...afectados]);
}

// Deja en cada entreno el número de series con medalla que tiene ahora.
async function recontarRecords(entrenos: string[]) {
  for (const lote of lotes(entrenos)) {
    const { data, error } = await supabase
      .from('workouts')
      .select('id, num_records, workout_exercises(workout_sets(es_pr, es_rec))')
      .in('id', lote);
    if (error) throw error;
    for (const entreno of data as any[]) {
      let total = 0;
      for (const e of entreno.workout_exercises) {
        for (const s of e.workout_sets) total += (s.es_pr ? 1 : 0) + (s.es_rec ? 1 : 0);
      }
      if (total === entreno.num_records) continue;
      const { error: errorEntreno } = await supabase.from('workouts').update({ num_records: total }).eq('id', entreno.id);
      if (errorEntreno) throw errorEntreno;
    }
  }
}

// Igual que recalcularRecords, pero para después de haber guardado o borrado un entreno:
// los datos ya están hechos, así que un fallo aquí no debe hacer creer que no se guardó nada.
// Reintenta una vez y devuelve false si no ha podido.
export async function recalcularSinFallar(usuario: string, ids: string[], entrenos: string[] = []) {
  for (let intento = 0; intento < 2; intento++) {
    try {
      await recalcularRecords(usuario, ids, entrenos);
      return true;
    } catch (e) {
      if (intento === 1) console.warn('No se pudieron recalcular los récords', e);
    }
  }
  return false;
}
