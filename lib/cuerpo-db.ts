import { CAMPOS, type DatosRegistro, type Registro } from './cuerpo';
import { supabase } from './supabase';

const POR_PAGINA = 1000; // Supabase devuelve como mucho 1.000 filas de golpe
const COLUMNAS = ['id', 'fecha', 'notas', ...CAMPOS.map((c) => c.clave)].join(', ');

// Los números llegan a veces como texto ("72.50").
const numero = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export function aRegistro(fila: any): Registro {
  const r: any = { id: fila.id, fecha: fila.fecha, notas: fila.notas ?? null };
  for (const c of CAMPOS) r[c.clave] = numero(fila[c.clave]);
  return r;
}

// Todos tus registros, del más reciente al más antiguo.
export async function cargarRegistros(): Promise<Registro[]> {
  const lista: Registro[] = [];
  for (let primero = 0; ; primero += POR_PAGINA) {
    const { data, error } = await supabase
      .from('body_measurements')
      .select(COLUMNAS)
      .order('fecha', { ascending: false })
      .range(primero, primero + POR_PAGINA - 1);
    if (error) throw error;
    lista.push(...(data as any[]).map(aRegistro));
    if (data.length < POR_PAGINA) break;
  }
  return lista;
}

// El peso de tus dos últimos registros con peso (para la tarjeta del perfil).
export async function cargarUltimosPesos(): Promise<{ fecha: string; peso: number }[]> {
  const { data, error } = await supabase
    .from('body_measurements')
    .select('fecha, peso_kg')
    .not('peso_kg', 'is', null)
    .order('fecha', { ascending: false })
    .limit(2);
  if (error) throw error;
  return (data as any[]).map((f) => ({ fecha: f.fecha as string, peso: Number(f.peso_kg) }));
}

const YA_EXISTE = 'Ya tienes un registro de ese día. Ábrelo desde la lista para editarlo.';

// Crea un registro (sin id) o actualiza uno que ya existe.
export async function guardarRegistro(datos: DatosRegistro, id?: string): Promise<void> {
  if (id) {
    // Con ".select().single()" se nota si no se cambió nada (por ejemplo, si el registro ya no existe).
    const { error } = await supabase.from('body_measurements').update(datos).eq('id', id).select('id').single();
    if (error) throw error.code === '23505' ? new Error(YA_EXISTE) : error;
    return;
  }
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) throw new Error('No hay sesión iniciada.');
  const { error } = await supabase.from('body_measurements').insert({ ...datos, owner_id: usuario });
  if (error) throw error.code === '23505' ? new Error(YA_EXISTE) : error;
}

export async function borrarRegistro(id: string): Promise<void> {
  const { error } = await supabase.from('body_measurements').delete().eq('id', id).select('id').single();
  if (error) throw error;
}
