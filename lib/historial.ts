import { supabase } from './supabase';

export type TipoSerieGuardada = 'normal' | 'calentamiento' | 'dropset' | 'fallo';
export type SerieGuardada = {
  orden: number;
  peso_kg: number | null;
  reps: number | null;
  duracion_s: number | null;
  distancia_m: number | null;
  tipo_serie: TipoSerieGuardada;
};

export function textoSerie(serie: SerieGuardada) {
  const partes: string[] = [];
  if (serie.distancia_m != null) partes.push(`${serie.distancia_m} m`);
  if (serie.peso_kg != null) partes.push(`${serie.peso_kg.toLocaleString('es-ES')} kg`);
  if (serie.reps != null) partes.push(`${serie.reps} reps`);
  if (serie.duracion_s != null) partes.push(`${serie.duracion_s} s`);
  return partes.join(' × ') || '—';
}

export type EntrenoGuardado = {
  id: string;
  nombre: string;
  notas: string | null;
  inicio: string;
  fin: string | null;
  volumen_total: number;
  workout_exercises: {
    id: string;
    orden: number;
    exercise_id: string;
    notas: string | null;
    superserie: number | null;
    exercises: { nombre: string; imagen_url: string | null } | null;
    workout_sets: SerieGuardada[];
  }[];
};

const CAMPOS =
  'id, nombre, notas, inicio, fin, volumen_total, workout_exercises(id, orden, exercise_id, notas, superserie, exercises(nombre, imagen_url), workout_sets(orden, peso_kg, reps, duracion_s, distancia_m, tipo_serie))';

// La base de datos no garantiza el orden de las filas anidadas.
function ordenar(entreno: EntrenoGuardado) {
  entreno.workout_exercises.sort((a, b) => a.orden - b.orden);
  entreno.workout_exercises.forEach((e) => e.workout_sets.sort((a, b) => a.orden - b.orden));
  return entreno;
}

export async function listarEntrenos(limite: number) {
  const { data, error } = await supabase
    .from('workouts')
    .select(CAMPOS)
    .not('fin', 'is', null)
    .order('inicio', { ascending: false })
    .range(0, limite - 1);
  if (error) throw error;
  return (data as unknown as EntrenoGuardado[]).map(ordenar);
}

export async function obtenerEntreno(id: string) {
  const { data, error } = await supabase.from('workouts').select(CAMPOS).eq('id', id).single();
  if (error) throw error;
  return ordenar(data as unknown as EntrenoGuardado);
}

export async function borrarEntreno(id: string) {
  const { error } = await supabase.from('workouts').delete().eq('id', id).select('id').single();
  if (error) throw error;
}

export function fecha(iso: string) {
  const texto = new Date(iso).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function cifras(e: EntrenoGuardado) {
  const min = e.fin ? Math.round((Date.parse(e.fin) - Date.parse(e.inicio)) / 60000) : 0;
  return {
    duracion: min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`,
    volumen: `${Number(e.volumen_total).toLocaleString('es-ES')} kg`,
    series: String(e.workout_exercises.reduce((n, x) => n + x.workout_sets.length, 0)),
  };
}
