import { invalidarAnterior } from './anterior';
import type { TipoEjercicio } from './ejercicios';
import { invalidarMarcas, recalcularSinFallar } from './records-db';
import { supabase } from './supabase';
import { LADO_CORTO, type Lado, type TipoSerie } from './tipos-serie';
import { marcarCambioHistorial } from './version-historial';

export type SerieGuardada = {
  orden: number;
  peso_kg: number | null;
  reps: number | null;
  duracion_s: number | null;
  distancia_m: number | null;
  tipo_serie: TipoSerie;
  lado?: Lado | null; // solo en las series unilaterales
  es_pr?: boolean; // récord de peso
  es_rec?: boolean; // récord de tonelaje
};

export function textoSerie(serie: SerieGuardada) {
  const partes: string[] = [];
  if (serie.distancia_m != null) partes.push(`${serie.distancia_m} m`);
  if (serie.peso_kg != null) partes.push(`${serie.peso_kg.toLocaleString('es-ES')} kg`);
  if (serie.reps != null) partes.push(`${serie.reps} reps`);
  if (serie.duracion_s != null) partes.push(`${serie.duracion_s} s`);
  return partes.join(' × ') || '—';
}

// Lo mismo, con el lado si la serie es unilateral: "20 kg × 10 reps · Izq".
export function textoSerieConLado(serie: SerieGuardada) {
  return serie.lado ? `${textoSerie(serie)} · ${LADO_CORTO[serie.lado]}` : textoSerie(serie);
}

export type EntrenoGuardado = {
  id: string;
  nombre: string;
  notas: string | null;
  inicio: string;
  fin: string | null;
  volumen_total: number;
  num_records: number;
  workout_exercises: {
    id: string;
    orden: number;
    exercise_id: string;
    notas: string | null;
    superserie: number | null;
    exercises: { nombre: string; imagen_url: string | null; tipo: TipoEjercicio; equipamiento: string | null } | null;
    workout_sets: SerieGuardada[];
  }[];
};

const CAMPOS =
  'id, nombre, notas, inicio, fin, volumen_total, num_records, workout_exercises(id, orden, exercise_id, notas, superserie, exercises(nombre, imagen_url, tipo, equipamiento), workout_sets(orden, peso_kg, reps, duracion_s, distancia_m, tipo_serie, lado, es_pr, es_rec))';

// La base de datos no garantiza el orden de las filas anidadas.
function ordenar(entreno: EntrenoGuardado) {
  entreno.workout_exercises.sort((a, b) => a.orden - b.orden);
  entreno.workout_exercises.forEach((e) => e.workout_sets.sort((a, b) => a.orden - b.orden));
  return entreno;
}

// Tus entrenos terminados, del más reciente al más antiguo: "cantidad" a partir de la posición "desde".
export async function listarEntrenos(desde: number, cantidad: number) {
  const { data, error } = await supabase
    .from('workouts')
    .select(CAMPOS)
    .not('fin', 'is', null)
    .order('inicio', { ascending: false })
    .order('id')
    .range(desde, desde + cantidad - 1);
  if (error) throw error;
  return (data as unknown as EntrenoGuardado[]).map(ordenar);
}

export async function obtenerEntreno(id: string) {
  const { data, error } = await supabase.from('workouts').select(CAMPOS).eq('id', id).single();
  if (error) throw error;
  return ordenar(data as unknown as EntrenoGuardado);
}

// Borra un entreno y rehace los récords de sus ejercicios con el historial que queda.
// Devuelve false si el entreno se borró pero no se pudieron recalcular los récords.
export async function borrarEntreno(id: string) {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  let ejercicios: string[] = [];
  if (usuario) {
    const { data, error: errorLeer } = await supabase.from('workout_exercises').select('exercise_id').eq('workout_id', id);
    if (errorLeer) throw errorLeer;
    ejercicios = [...new Set(data.map((e) => e.exercise_id as string))];
    // Se borran las marcas antes: si algo fallara después, se reconstruyen solas con el historial.
    await invalidarMarcas(usuario, ejercicios);
  }
  const { error } = await supabase.from('workouts').delete().eq('id', id).select('id').single();
  if (error) throw error;
  invalidarAnterior(); // la columna "Anterior" no debe seguir mostrando un entreno borrado
  // Las medallas de los entrenos posteriores dependían de este: se vuelven a calcular.
  const alDia = usuario ? await recalcularSinFallar(usuario, ejercicios) : true;
  marcarCambioHistorial();
  return alDia;
}

export function fecha(iso: string) {
  const texto = new Date(iso).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function cifras(e: EntrenoGuardado) {
  const min = e.fin ? Math.round((Date.parse(e.fin) - Date.parse(e.inicio)) / 60000) : 0;
  const series = e.workout_exercises.flatMap((x) => x.workout_sets);
  return {
    duracion: min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`,
    // Volumen = series × reps; tonelaje = series × reps × peso (en la base de datos se llama volumen_total).
    volumen: `${series.reduce((n, x) => n + (x.reps ?? 0), 0).toLocaleString('es-ES')} reps`,
    tonelaje: `${Number(e.volumen_total).toLocaleString('es-ES')} kg`,
    series: String(series.length),
  };
}
