// Amigos: buscar gente, solicitudes, privacidad y lo que se ve de un amigo.
// Todo lo de un amigo (entrenos, récords, cuerpo...) llega por funciones de la base de datos que comprueban
// la amistad y la privacidad; las tablas siguen siendo solo del dueño (ver supabase/amigos.sql).
import {
  amistadCon,
  MIN_BUSQUEDA,
  limpiarBusqueda,
  normalizarPrivacidad,
  type Amistad,
  type Categoria,
  type FilaAmistad,
  type PerfilAmigo,
  type PerfilBasico,
  type Privacidad,
  type Visibilidad,
} from './amigos-util';
import type { RutinaDB } from './rutinas-conv';
import type { Carpeta } from './rutinas';
import { aRegistro } from './cuerpo-db';
import type { Registro } from './cuerpo';
import type { TipoEjercicio } from './ejercicios';
import type { EntrenoGuardado } from './historial';
import { supabase } from './supabase';

const CAMPOS_PERFIL = 'id, username, display_name, avatar_url';

async function usuarioActual() {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) throw new Error('No has iniciado sesión.');
  return usuario;
}

// Ordena las nuevas solicitudes y amigos por nombre, sin distinguir mayúsculas.
const porNombre = (a: PerfilBasico, b: PerfilBasico) =>
  (a.display_name || a.username).localeCompare(b.display_name || b.username, 'es', { sensitivity: 'base' });

// ---------------------------------------------------------------- amistades

export type Solicitud = { id: string; perfil: PerfilBasico; creada_en: string };
export type Amistades = {
  amigos: { id: string; perfil: PerfilBasico }[]; // id = id de la amistad (para poder borrarla)
  recibidas: Solicitud[];
  enviadas: Solicitud[];
  filas: FilaAmistad[];
};

export async function cargarAmistades(): Promise<Amistades> {
  const yo = await usuarioActual();
  const { data, error } = await supabase
    .from('friendships')
    .select('id, solicitante_id, destinatario_id, estado, creada_en')
    .order('creada_en', { ascending: false });
  if (error) throw error;
  const filas = data as (FilaAmistad & { creada_en: string })[];

  const otros = [...new Set(filas.map((f) => (f.solicitante_id === yo ? f.destinatario_id : f.solicitante_id)))];
  const perfiles = new Map<string, PerfilBasico>();
  if (otros.length > 0) {
    const { data: lista, error: errorPerfiles } = await supabase.from('profiles').select(CAMPOS_PERFIL).in('id', otros);
    if (errorPerfiles) throw errorPerfiles;
    for (const p of lista as PerfilBasico[]) perfiles.set(p.id, p);
  }

  const resultado: Amistades = { amigos: [], recibidas: [], enviadas: [], filas };
  for (const f of filas) {
    const perfil = perfiles.get(f.solicitante_id === yo ? f.destinatario_id : f.solicitante_id);
    if (!perfil) continue;
    if (f.estado === 'aceptada') resultado.amigos.push({ id: f.id, perfil });
    else if (f.solicitante_id === yo) resultado.enviadas.push({ id: f.id, perfil, creada_en: f.creada_en });
    else resultado.recibidas.push({ id: f.id, perfil, creada_en: f.creada_en });
  }
  resultado.amigos.sort((a, b) => porNombre(a.perfil, b.perfil));
  return resultado;
}

// Cuántas solicitudes tienes sin responder (para el aviso de Inicio).
export async function contarSolicitudesRecibidas(): Promise<number> {
  const yo = await usuarioActual();
  const { count, error } = await supabase
    .from('friendships')
    .select('id', { count: 'exact', head: true })
    .eq('destinatario_id', yo)
    .eq('estado', 'pendiente');
  if (error) throw error;
  return count ?? 0;
}

export type ResultadoBusqueda = { perfil: PerfilBasico; amistad: Amistad; filaId: string | null };

// Busca personas cuyo nombre de usuario empiece por lo escrito. Nunca te devuelve a ti.
export async function buscarPersonas(texto: string, filas: FilaAmistad[]): Promise<ResultadoBusqueda[]> {
  const yo = await usuarioActual();
  const buscado = limpiarBusqueda(texto);
  if (buscado.length < MIN_BUSQUEDA) return [];
  // "_" es un comodín en "like": se escapa para que busque el carácter tal cual.
  const patron = `${buscado.replace(/[_\\]/g, '\\$&')}%`;
  const { data, error } = await supabase
    .from('profiles')
    .select(CAMPOS_PERFIL)
    .ilike('username', patron)
    .neq('id', yo)
    .order('username')
    .limit(15);
  if (error) throw error;
  return (data as PerfilBasico[]).map((perfil) => {
    const { amistad, fila } = amistadCon(yo, perfil.id, filas);
    return { perfil, amistad, filaId: fila?.id ?? null };
  });
}

export async function enviarSolicitud(destinatario: string): Promise<void> {
  const yo = await usuarioActual();
  const { error } = await supabase.from('friendships').insert({ solicitante_id: yo, destinatario_id: destinatario });
  if (error) {
    if (error.code === '23505') throw new Error('Ya hay una solicitud entre vosotros. Actualiza la pantalla para verla.');
    throw error;
  }
}

export async function aceptarSolicitud(id: string): Promise<void> {
  // ".select().single()" avisa si no se cambió nada (por ejemplo, si la otra persona la canceló).
  const { error } = await supabase.from('friendships').update({ estado: 'aceptada' }).eq('id', id).select('id').single();
  if (error) throw error.code === 'PGRST116' ? new Error('Esa solicitud ya no existe.') : error;
}

// Rechaza una solicitud, cancela una que enviaste o deja de ser amigo.
export async function borrarAmistad(id: string): Promise<void> {
  const { error } = await supabase.from('friendships').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------- privacidad

export async function cargarPrivacidad(): Promise<Privacidad> {
  const yo = await usuarioActual();
  const { data, error } = await supabase.from('ajustes_privacidad').select('*').eq('user_id', yo).maybeSingle();
  if (error) throw error;
  return normalizarPrivacidad(data);
}

export async function guardarPrivacidad(categoria: Categoria, valor: Visibilidad): Promise<void> {
  const yo = await usuarioActual();
  // "upsert": si por lo que sea aún no existe tu fila de privacidad, se crea con los valores por defecto.
  const { error } = await supabase.from('ajustes_privacidad').upsert({ user_id: yo, [categoria]: valor }, { onConflict: 'user_id' });
  if (error) throw error;
}

// ---------------------------------------------------------------- lo que se ve de otra persona

// Las funciones de la base de datos devuelven un error 42501 cuando no tienes permiso.
export function sinPermiso(e: unknown) {
  return !!e && typeof e === 'object' && (e as { code?: string }).code === '42501';
}

async function llamar<T>(funcion: string, argumentos: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(funcion, argumentos);
  if (error) throw error;
  return data as T;
}

export async function cargarPerfilAmigo(id: string): Promise<PerfilAmigo | null> {
  return (await llamar<PerfilAmigo | null>('amigo_perfil', { p_amigo: id })) ?? null;
}

export type EntrenoDeAmigo = EntrenoGuardado & { usuario: PerfilBasico };

// Igual que en tus entrenos: la base de datos no garantiza el orden de las filas anidadas.
function ordenar<T extends EntrenoGuardado>(entreno: T): T {
  entreno.workout_exercises.sort((a, b) => a.orden - b.orden);
  entreno.workout_exercises.forEach((e) => e.workout_sets.sort((a, b) => a.orden - b.orden));
  return entreno;
}

export async function entrenosDeAmigo(id: string, limite: number): Promise<EntrenoGuardado[]> {
  return (await llamar<EntrenoGuardado[]>('amigo_entrenos', { p_amigo: id, p_limite: limite })).map(ordenar);
}

export async function entrenoDeAmigo(id: string): Promise<EntrenoDeAmigo> {
  return ordenar(await llamar<EntrenoDeAmigo>('amigo_entreno', { p_id: id }));
}

// Los últimos entrenos de todos tus amigos que te dejan verlos.
export async function actividadDeAmigos(limite: number): Promise<EntrenoDeAmigo[]> {
  return (await llamar<EntrenoDeAmigo[]>('feed_amigos', { p_limite: limite, p_antes: null })).map(ordenar);
}

export type RecordAmigo = {
  exercise_id: string;
  nombre: string;
  imagen_url: string | null;
  tipo: TipoEjercicio;
  mejor_peso: number | null;
  mejor_volumen_serie: number | null;
  mejor_1rm_estimado: number | null;
  updated_at: string;
};

const numero = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function recordsDeAmigo(id: string): Promise<RecordAmigo[]> {
  const filas = await llamar<any[]>('amigo_records', { p_amigo: id });
  return filas.map((f) => ({
    ...f,
    mejor_peso: numero(f.mejor_peso),
    mejor_volumen_serie: numero(f.mejor_volumen_serie),
    mejor_1rm_estimado: numero(f.mejor_1rm_estimado),
  }));
}

export async function cuerpoDeAmigo(id: string): Promise<Registro[]> {
  return (await llamar<any[]>('amigo_cuerpo', { p_amigo: id })).map(aRegistro);
}

export async function rutinasDeAmigo(id: string): Promise<{ carpetas: Carpeta[]; rutinas: RutinaDB[] }> {
  return llamar('amigo_rutinas', { p_amigo: id });
}
