import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Vibration } from 'react-native';
import { ajustesGenerales } from './ajustes';
import { useAuth } from './auth';
import type { EjercicioResumen, TipoEjercicio } from './ejercicios';
import { sonarFinDescanso } from './sonido';
import type { Lado, TipoSerie } from './tipos-serie';
import { aNumero, esCorporal, nuevaClave, nuevaSerie, siguienteSerie } from './util-entreno';

// Estas utilidades viven en util-entreno.ts; se reexportan para no cambiar los imports que ya existen.
export { aNumero, aNumeroONulo, DESCANSO_POR_DEFECTO, esCorporal, faltaAlgo, minutos } from './util-entreno';

// Los valores se guardan como texto, tal como se escriben ("22," mientras se teclea).
// Según el tipo de ejercicio solo se usan algunos: peso+reps, solo reps, tiempo, o distancia+tiempo.
export type Serie = {
  clave: string;
  peso: string;
  reps: string;
  duracion: string; // segundos
  distancia: string; // metros
  hecha: boolean;
  tipo: TipoSerie;
  lado?: Lado | null; // solo en las unilaterales; null (o nada, en entrenos empezados con una versión anterior) = los dos
};

export type EjercicioEntreno = {
  clave: string;
  exercise_id: string;
  nombre: string;
  imagen_url: string | null;
  tipo: TipoEjercicio;
  equipamiento?: string | null; // para saber si es de peso corporal (falta en entrenos empezados con una versión anterior)
  series: Serie[];
  descanso?: number; // segundos; 0 = sin temporizador
  notas?: string;
  superserie?: number | null; // mismo número = mismo grupo; adyacentes en la lista
};

// El descanso se guarda como hora de fin para que siga contando aunque se cierre la app.
export type Descanso = { fin: number; total: number };

export type EntrenoActivo = {
  inicio: number;
  ejercicios: EjercicioEntreno[];
  descanso?: Descanso | null;
  rutina?: { id: string; nombre: string } | null; // la rutina de la que se ha partido, si la hay
};

// Las cifras del entreno. Solo cuentan las series marcadas como hechas.
// - Volumen = series × reps: todas las repeticiones, lleven peso o no.
// - Tonelaje = series × reps × peso: solo las de peso y reps. En la base de datos se guarda como volumen_total.
export function resumen(entreno: EntrenoActivo) {
  let series = 0;
  let reps = 0;
  let tonelaje = 0;
  for (const ejercicio of entreno.ejercicios) {
    for (const serie of ejercicio.series) {
      if (!serie.hecha) continue;
      series++;
      if (ejercicio.tipo === 'peso_reps' || ejercicio.tipo === 'reps') reps += aNumero(serie.reps);
      if (ejercicio.tipo === 'peso_reps') tonelaje += aNumero(serie.peso) * aNumero(serie.reps);
    }
  }
  return { series, reps, tonelaje };
}

// Quien recibe los cambios: el entreno en curso, o el borrador de una rutina (ver borrador-rutina.ts).
export type Cambiar = (accion: (entreno: EntrenoActivo) => EntrenoActivo) => void;

// Todas las acciones que modifican los ejercicios y series. Se usan igual para entrenar y para editar rutinas.
export function crearAcciones(cambiar: Cambiar) {
  function cambiarEjercicio(clave: string, accion: (e: EjercicioEntreno) => EjercicioEntreno) {
    cambiar((entreno) => ({
      ...entreno,
      ejercicios: entreno.ejercicios.map((e) => (e.clave === clave ? accion(e) : e)),
    }));
  }

  return {
    anadirEjercicios: (nuevos: EjercicioResumen[]) =>
      cambiar((entreno) => ({
        ...entreno,
        ejercicios: [
          ...entreno.ejercicios,
          ...nuevos.map((e) => ({
            clave: nuevaClave(),
            exercise_id: e.id,
            nombre: e.nombre,
            imagen_url: e.imagen_url,
            tipo: e.tipo,
            equipamiento: e.equipamiento,
            series: [nuevaSerie()],
          })),
        ],
      })),
    quitarEjercicio: (clave: string) =>
      cambiar((entreno) => ({ ...entreno, ejercicios: entreno.ejercicios.filter((e) => e.clave !== clave) })),
    anadirSerie: (clave: string) =>
      cambiarEjercicio(clave, (e) => ({ ...e, series: [...e.series, siguienteSerie(e.series)] })),
    quitarSerie: (clave: string, serie: string) =>
      cambiarEjercicio(clave, (e) => ({ ...e, series: e.series.filter((s) => s.clave !== serie) })),
    cambiarSerie: (clave: string, serie: string, cambios: Partial<Serie>) =>
      cambiarEjercicio(clave, (e) => ({
        ...e,
        series: e.series.map((s) => (s.clave === serie ? { ...s, ...cambios } : s)),
      })),
    // Pone el mismo peso a varias series de un ejercicio de una vez.
    ponerPeso: (clave: string, series: string[], peso: string) =>
      cambiarEjercicio(clave, (e) => ({ ...e, series: e.series.map((s) => (series.includes(s.clave) ? { ...s, peso } : s)) })),
    cambiarDescanso: (clave: string, segundos: number) => cambiarEjercicio(clave, (e) => ({ ...e, descanso: segundos })),
    empezarDescanso: (segundos: number) =>
      cambiar((entreno) => ({
        ...entreno,
        descanso: segundos > 0 ? { fin: Date.now() + segundos * 1000, total: segundos } : null,
      })),
    ajustarDescanso: (segundos: number) =>
      cambiar((entreno) =>
        entreno.descanso
          ? {
              ...entreno,
              descanso: {
                fin: entreno.descanso.fin + segundos * 1000,
                total: Math.max(1, entreno.descanso.total + segundos),
              },
            }
          : entreno
      ),
    saltarDescanso: () => cambiar((entreno) => ({ ...entreno, descanso: null })),
    cambiarNotas: (clave: string, notas: string) => cambiarEjercicio(clave, (e) => ({ ...e, notas })),
    // Deja los ejercicios en el orden de "claves".
    ordenarEjercicios: (claves: string[]) =>
      cambiar((entreno) => ({
        ...entreno,
        ejercicios: [...entreno.ejercicios].sort((a, b) => claves.indexOf(a.clave) - claves.indexOf(b.clave)),
      })),
    // Agrupa los ejercicios elegidos como superserie, dejándolos uno junto a otro.
    agruparSuperserie: (claves: string[]) =>
      cambiar((entreno) => {
        const grupo = Math.max(0, ...entreno.ejercicios.map((e) => e.superserie ?? 0)) + 1;
        const idx = entreno.ejercicios.findIndex((e) => e.clave === claves[0]);
        const resto = entreno.ejercicios.filter((e) => !claves.includes(e.clave));
        const elegidos = claves
          .map((c) => entreno.ejercicios.find((e) => e.clave === c))
          .filter((e): e is EjercicioEntreno => !!e)
          .map((e) => ({ ...e, superserie: grupo }));
        const ejercicios = [...resto.slice(0, idx), ...elegidos, ...resto.slice(idx)];
        return { ...entreno, ejercicios };
      }),
    quitarDeSuperserie: (clave: string) =>
      cambiar((entreno) => {
        const ejercicio = entreno.ejercicios.find((e) => e.clave === clave);
        const grupo = ejercicio?.superserie;
        let ejercicios = entreno.ejercicios.map((e) => (e.clave === clave ? { ...e, superserie: null } : e));
        // Si solo queda uno en el grupo, deja de ser superserie.
        if (grupo && ejercicios.filter((e) => e.superserie === grupo).length === 1) {
          ejercicios = ejercicios.map((e) => (e.superserie === grupo ? { ...e, superserie: null } : e));
        }
        return { ...entreno, ejercicios };
      }),
    // Cambia de ejercicio conservando series, notas y descanso.
    // Al pasar a uno de peso corporal se quita el peso: los kilos del press banca no son el lastre de una dominada.
    sustituirEjercicio: (clave: string, nuevo: EjercicioResumen) =>
      cambiarEjercicio(clave, (e) => ({
        ...e,
        exercise_id: nuevo.id,
        nombre: nuevo.nombre,
        imagen_url: nuevo.imagen_url,
        tipo: nuevo.tipo,
        equipamiento: nuevo.equipamiento,
        series:
          esCorporal(nuevo.equipamiento) && !esCorporal(e.equipamiento) ? e.series.map((s) => ({ ...s, peso: '' })) : e.series,
      })),
  };
}

export type Contexto = ReturnType<typeof crearAcciones> & {
  entreno: EntrenoActivo | null;
  cargado: boolean;
  // "entreno": lo que se ve es el entreno en curso.
  // "rutina": se está editando una rutina (sin series hechas, con descansos).
  // "edicion": se está editando un entreno ya guardado (sin series hechas ni descansos).
  destino: 'entreno' | 'rutina' | 'edicion';
  empezar: () => void;
  // Empieza un entreno con estos ejercicios (los de una rutina), sustituyendo el que hubiera.
  empezarDesde: (ejercicios: EjercicioEntreno[], rutina?: { id: string; nombre: string }) => void;
  descartar: () => void;
};

export const EntrenoContext = createContext<Contexto | null>(null);

export function EntrenoProvider({ children }: { children: ReactNode }) {
  const usuario = useAuth().session?.user.id ?? null;
  // "de" indica de qué usuario es el entreno que hay en memoria.
  const [estado, setEstado] = useState<{ de: string | null; entreno: EntrenoActivo | null }>({
    de: null,
    entreno: null,
  });
  const cargado = usuario !== null && estado.de === usuario;

  // Recupera el entreno en curso al abrir la app.
  useEffect(() => {
    if (!usuario) return;
    let vigente = true;
    AsyncStorage.getItem(`entreno:${usuario}`)
      .then((texto) => (texto ? (JSON.parse(texto) as EntrenoActivo) : null))
      .catch(() => null)
      .then((entreno) => {
        if (vigente) setEstado({ de: usuario, entreno });
      });
    return () => {
      vigente = false;
    };
  }, [usuario]);

  // Guarda cada cambio en el móvil.
  useEffect(() => {
    if (!cargado) return;
    const clave = `entreno:${usuario}`;
    const tarea = estado.entreno
      ? AsyncStorage.setItem(clave, JSON.stringify(estado.entreno))
      : AsyncStorage.removeItem(clave);
    tarea.catch(() => {});
  }, [cargado, usuario, estado]);

  // Vibra al acabar el descanso, mientras la app esté abierta.
  const finDescanso = cargado ? estado.entreno?.descanso?.fin : undefined;
  useEffect(() => {
    if (!finDescanso) return;
    const aviso = setTimeout(() => {
      // Si la app estaba cerrada y el descanso acabó hace rato, no se avisa.
      if (Date.now() - finDescanso < 3000) {
        const { vibrar, sonido } = ajustesGenerales();
        if (vibrar) Vibration.vibrate();
        if (sonido) sonarFinDescanso();
      }
      cambiar((entreno) => ({ ...entreno, descanso: null }));
    }, Math.max(0, finDescanso - Date.now()));
    return () => clearTimeout(aviso);
  }, [finDescanso]);

  function cambiar(accion: (entreno: EntrenoActivo) => EntrenoActivo) {
    setEstado((actual) => (actual.entreno ? { ...actual, entreno: accion(actual.entreno) } : actual));
  }

  const valor: Contexto = {
    entreno: cargado ? estado.entreno : null,
    cargado,
    destino: 'entreno',
    empezar: () =>
      setEstado((actual) =>
        actual.entreno ? actual : { ...actual, entreno: { inicio: Date.now(), ejercicios: [] } }
      ),
    empezarDesde: (ejercicios, rutina) =>
      setEstado((actual) => ({ ...actual, entreno: { inicio: Date.now(), ejercicios, rutina: rutina ?? null } })),
    descartar: () => setEstado((actual) => ({ ...actual, entreno: null })),
    ...crearAcciones(cambiar),
  };

  return <EntrenoContext.Provider value={valor}>{children}</EntrenoContext.Provider>;
}

export function useEntreno() {
  const contexto = useContext(EntrenoContext);
  if (!contexto) throw new Error('useEntreno necesita EntrenoProvider');
  return contexto;
}
