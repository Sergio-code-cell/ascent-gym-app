import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { mensajeError } from './errores';

export type TipoEjercicio = 'peso_reps' | 'reps' | 'tiempo' | 'distancia_tiempo';

export const TIPOS_EJERCICIO: { valor: TipoEjercicio; texto: string }[] = [
  { valor: 'peso_reps', texto: 'Peso y repeticiones' },
  { valor: 'reps', texto: 'Solo repeticiones' },
  { valor: 'tiempo', texto: 'Tiempo' },
  { valor: 'distancia_tiempo', texto: 'Distancia y tiempo' },
];

export type EjercicioResumen = {
  id: string;
  owner_id: string | null;
  nombre: string;
  nombre_en: string | null;
  musculo_principal: string;
  equipamiento: string | null;
  imagen_url: string | null;
  tipo: TipoEjercicio;
};

export type Ejercicio = EjercicioResumen & {
  musculos_secundarios: string[];
  parte_cuerpo: string | null;
  pasos: string[] | null;
  instrucciones: string | null;
  gif_url: string | null;
};

// Para buscar sin que importen las mayúsculas ni las tildes.
export function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function mayuscula(texto: string) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

type EjercicioIndexado = EjercicioResumen & { busqueda: string };

// El catálogo se descarga una vez y se guarda en memoria mientras la app está abierta.
let cache: { usuario: string; lista: EjercicioIndexado[] } | null = null;

async function descargarCatalogo(): Promise<EjercicioIndexado[]> {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id ?? '';
  if (cache?.usuario === usuario) return cache.lista;

  // Supabase devuelve como máximo 1000 filas por consulta, así que se pide por páginas.
  const PAGINA = 1000;
  const filas: EjercicioResumen[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await supabase
      .from('exercises')
      .select('id, owner_id, nombre, nombre_en, musculo_principal, equipamiento, imagen_url, tipo')
      .order('nombre')
      .order('id')
      .range(desde, desde + PAGINA - 1);
    if (error) throw error;
    filas.push(...data);
    if (data.length < PAGINA) break;
  }

  const lista = filas.map((e) => ({ ...e, busqueda: normalizar(`${e.nombre} ${e.nombre_en ?? ''}`) }));
  cache = { usuario, lista };
  return lista;
}

// El equipamiento de un ejercicio decide cuánto se sube el peso en las sugerencias de progresión.
// Se guarda en memoria mientras la app está abierta.
const equipamientos = new Map<string, Promise<string | null>>();

export function equipamientoDe(exerciseId: string): Promise<string | null> {
  let promesa = equipamientos.get(exerciseId);
  if (!promesa) {
    promesa = Promise.resolve(
      supabase
        .from('exercises')
        .select('equipamiento')
        .eq('id', exerciseId)
        .single()
        .then(({ data, error }) => {
          if (error) {
            equipamientos.delete(exerciseId); // que se pueda reintentar
            return null;
          }
          return (data?.equipamiento as string | null) ?? null;
        })
    );
    equipamientos.set(exerciseId, promesa);
  }
  return promesa;
}

// Pantallas que tienen que volver a cargar cuando cambia el catálogo.
const oyentes = new Set<() => void>();

// El músculo principal de unos ejercicios concretos, sin descargar el catálogo entero.
// Se guarda en memoria mientras la app está abierta.
const musculosPrincipales = new Map<string, string>();

export function useMusculosDe(ids: string[]) {
  const clave = [...new Set(ids)].sort().join(',');
  const [, repintar] = useState(0);
  const [intento, setIntento] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const faltan = clave.split(',').filter((id) => id && !musculosPrincipales.has(id));
    if (faltan.length === 0) return;
    let vigente = true;
    supabase
      .from('exercises')
      .select('id, musculo_principal')
      .in('id', faltan)
      .then(({ data, error: fallo }) => {
        for (const e of data ?? []) musculosPrincipales.set(e.id, e.musculo_principal);
        // Los que ya no existen se quedan sin músculo, para no pedirlos una y otra vez.
        if (!fallo) for (const id of faltan) if (!musculosPrincipales.has(id)) musculosPrincipales.set(id, '');
        if (!vigente) return;
        setError(fallo ? mensajeError(fallo) : null);
        repintar((n) => n + 1);
      });
    return () => {
      vigente = false;
    };
  }, [clave, intento]);

  // Si se crea o se cambia un ejercicio propio se vacía lo guardado: hay que volver a pedirlo.
  useEffect(() => {
    const repetir = () => setIntento((n) => n + 1);
    oyentes.add(repetir);
    return () => {
      oyentes.delete(repetir);
    };
  }, []);

  const completo = clave.split(',').every((id) => !id || musculosPrincipales.has(id));
  return {
    musculos: musculosPrincipales as ReadonlyMap<string, string>,
    cargando: !completo && !error,
    error: completo ? null : error,
    reintentar: () => {
      setError(null);
      setIntento((n) => n + 1);
    },
  };
}

function invalidarCatalogo() {
  cache = null;
  equipamientos.clear();
  musculosPrincipales.clear();
  oyentes.forEach((avisar) => avisar());
}

export function useCatalogo() {
  const [lista, setLista] = useState<EjercicioIndexado[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setLista(await descargarCatalogo());
    } catch (e: any) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
    oyentes.add(cargar);
    return () => {
      oyentes.delete(cargar);
    };
  }, [cargar]);

  const reintentar = () => {
    setCargando(true);
    cargar();
  };

  return { lista, cargando, error, reintentar };
}

export async function obtenerEjercicio(id: string): Promise<Ejercicio> {
  const { data, error } = await supabase
    .from('exercises')
    .select(
      'id, owner_id, nombre, nombre_en, musculo_principal, musculos_secundarios, parte_cuerpo, equipamiento, pasos, instrucciones, imagen_url, gif_url, tipo'
    )
    .eq('id', id)
    .single();
  if (error) throw error;
  return data as Ejercicio;
}

export type DatosEjercicio = {
  nombre: string;
  musculo_principal: string;
  musculos_secundarios: string[];
  equipamiento: string | null;
  instrucciones: string | null;
  tipo: TipoEjercicio;
};

// Crea un ejercicio propio, o lo actualiza si se pasa su id.
export async function guardarEjercicio(datos: DatosEjercicio, id?: string) {
  const usuario = (await supabase.auth.getSession()).data.session?.user.id;
  if (!usuario) throw new Error('No has iniciado sesión.');

  const consulta = id
    ? supabase.from('exercises').update(datos).eq('id', id)
    : supabase.from('exercises').insert({ ...datos, owner_id: usuario });
  const { error } = await consulta.select('id').single();
  if (error) throw error;
  invalidarCatalogo();
}

export async function borrarEjercicio(id: string) {
  const { error } = await supabase.from('exercises').delete().eq('id', id).select('id').single();
  if (error) {
    // 23503: el ejercicio está usado en una rutina o en un entreno.
    if (error.code === '23503') {
      throw new Error('No se puede borrar porque está en una rutina o en un entreno guardado.');
    }
    throw error;
  }
  invalidarCatalogo();
}
