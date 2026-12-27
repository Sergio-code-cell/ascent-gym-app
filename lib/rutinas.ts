import type { EjercicioEntreno } from './entreno';
import { ejerciciosAFilas, type RutinaDB } from './rutinas-conv';
import { supabase } from './supabase';

export type Carpeta = { id: string; nombre: string; orden: number };

const CAMPOS_RUTINA =
  'id, nombre, notas, folder_id, orden, dias_semana, routine_exercises(id, orden, exercise_id, descanso_segundos, notas, superserie, exercises(nombre, imagen_url, tipo, equipamiento), routine_sets(orden, tipo_serie, lado, reps_objetivo, peso_objetivo))';

async function usuarioActual() {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) throw new Error('No has iniciado sesión.');
  return usuario;
}

// Las nuevas rutinas y carpetas van al final: su orden es el mayor que haya + 1.
async function siguienteOrden(tabla: 'routines' | 'routine_folders') {
  const { data, error } = await supabase.from(tabla).select('orden').order('orden', { ascending: false }).limit(1);
  if (error) throw error;
  return (data[0]?.orden ?? -1) + 1;
}

// ---------------------------------------------------------------- leer

export async function listarRutinas() {
  const [carpetas, rutinas] = await Promise.all([
    supabase.from('routine_folders').select('id, nombre, orden').order('orden').order('id'),
    supabase.from('routines').select(CAMPOS_RUTINA).order('orden').order('created_at'),
  ]);
  if (carpetas.error) throw carpetas.error;
  if (rutinas.error) throw rutinas.error;
  return {
    carpetas: carpetas.data as Carpeta[],
    rutinas: rutinas.data as unknown as RutinaDB[],
  };
}

export async function listarCarpetas() {
  const { data, error } = await supabase.from('routine_folders').select('id, nombre, orden').order('orden').order('id');
  if (error) throw error;
  return data as Carpeta[];
}

export async function obtenerRutina(id: string) {
  const { data, error } = await supabase.from('routines').select(CAMPOS_RUTINA).eq('id', id).single();
  if (error) throw error;
  return data as unknown as RutinaDB;
}

// ---------------------------------------------------------------- rutinas

export type DatosRutina = {
  id: string | null; // null = rutina nueva
  nombre: string;
  notas: string;
  carpeta: string | null;
  dias: number[]; // días de la semana (1 = lunes ... 7 = domingo); vacía = sin día
  ejercicios: EjercicioEntreno[];
};

// Crea la rutina, o la actualiza si trae id. Devuelve su id.
// Al editar se guardan primero los ejercicios nuevos y solo después se borran los viejos,
// así si algo falla a medias la rutina anterior sigue intacta.
export async function guardarRutina(datos: DatosRutina) {
  const usuario = await usuarioActual();
  const filas = ejerciciosAFilas(datos.ejercicios);
  const campos = { nombre: datos.nombre, notas: datos.notas.trim() || null, folder_id: datos.carpeta, dias_semana: datos.dias };

  let id = datos.id;
  let antiguos: string[] = [];
  if (id) {
    const { data, error } = await supabase.from('routine_exercises').select('id').eq('routine_id', id);
    if (error) throw error;
    antiguos = data.map((f) => f.id);
    const { error: errorActualizar } = await supabase.from('routines').update(campos).eq('id', id).select('id').single();
    if (errorActualizar) throw errorActualizar;
  } else {
    const { data, error } = await supabase
      .from('routines')
      .insert({ ...campos, owner_id: usuario, orden: await siguienteOrden('routines') })
      .select('id')
      .single();
    if (error) throw error;
    id = data.id as string;
  }
  const rutinaId = id!;

  let nuevos: string[] = [];
  try {
    const creados = await supabase
      .from('routine_exercises')
      .insert(
        filas.map((f) => ({
          routine_id: rutinaId,
          exercise_id: f.exercise_id,
          orden: f.orden,
          descanso_segundos: f.descanso_segundos,
          notas: f.notas,
          superserie: f.superserie,
        }))
      )
      .select('id, orden');
    if (creados.error) throw creados.error;
    nuevos = creados.data.map((f) => f.id);

    const ids = new Map(creados.data.map((f) => [f.orden, f.id as string]));
    const series = filas.flatMap((f) => f.series.map((s) => ({ routine_exercise_id: ids.get(f.orden), ...s })));
    if (series.length > 0) {
      const { error } = await supabase.from('routine_sets').insert(series);
      if (error) throw error;
    }
  } catch (e) {
    // Se deshace lo que se hubiera creado; la rutina anterior no se ha tocado.
    if (nuevos.length > 0) await supabase.from('routine_exercises').delete().in('id', nuevos);
    if (!datos.id) await supabase.from('routines').delete().eq('id', rutinaId);
    throw e;
  }

  if (antiguos.length > 0) {
    const { error } = await supabase.from('routine_exercises').delete().in('id', antiguos);
    if (error) throw error;
  }
  return rutinaId;
}

export async function borrarRutina(id: string) {
  // Los entrenos hechos con esta rutina se conservan; solo pierden el enlace.
  const { error } = await supabase.from('routines').delete().eq('id', id).select('id').single();
  if (error) throw error;
}

export async function duplicarRutina(rutina: RutinaDB, ejercicios: EjercicioEntreno[]) {
  return guardarRutina({
    id: null,
    nombre: `${rutina.nombre} (copia)`.slice(0, 60),
    notas: rutina.notas ?? '',
    carpeta: rutina.folder_id,
    dias: [], // la copia no compite por los mismos días; se le ponen los que se quieran al editarla
    ejercicios,
  });
}

// Mueve la rutina a otra carpeta (o a ninguna) y la deja la última de esa carpeta.
export async function moverRutinaACarpeta(id: string, carpeta: string | null) {
  const { error } = await supabase
    .from('routines')
    .update({ folder_id: carpeta, orden: await siguienteOrden('routines') })
    .eq('id', id)
    .select('id')
    .single();
  if (error) throw error;
}

// ---------------------------------------------------------------- carpetas

export async function crearCarpeta(nombre: string) {
  const usuario = await usuarioActual();
  const { error } = await supabase
    .from('routine_folders')
    .insert({ owner_id: usuario, nombre, orden: await siguienteOrden('routine_folders') })
    .select('id')
    .single();
  if (error) throw error;
}

export async function renombrarCarpeta(id: string, nombre: string) {
  const { error } = await supabase.from('routine_folders').update({ nombre }).eq('id', id).select('id').single();
  if (error) throw error;
}

// Las rutinas de la carpeta no se borran: pasan a estar sin carpeta.
export async function borrarCarpeta(id: string) {
  const { error } = await supabase.from('routine_folders').delete().eq('id', id).select('id').single();
  if (error) throw error;
}

// ---------------------------------------------------------------- orden

// Guarda un nuevo orden: el primer id pasa a tener orden 0, el siguiente 1, etc.
export async function guardarOrden(tabla: 'routines' | 'routine_folders', ids: string[]) {
  const resultados = await Promise.all(
    ids.map((id, orden) => supabase.from(tabla).update({ orden }).eq('id', id).select('id').single())
  );
  const fallo = resultados.find((r) => r.error);
  if (fallo?.error) throw fallo.error;
}

// Devuelve la lista con el elemento de la posición "i" movido una posición, o null si no se puede.
export function mover<T>(lista: T[], i: number, direccion: -1 | 1): T[] | null {
  const j = i + direccion;
  if (i < 0 || j < 0 || j >= lista.length) return null;
  const copia = [...lista];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
}
