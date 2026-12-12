import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './auth';
import type { EjercicioResumen } from './ejercicios';

// Peso y reps se guardan como texto, tal como se escriben ("22," mientras se teclea).
export type Serie = { clave: string; peso: string; reps: string; hecha: boolean };

export type EjercicioEntreno = {
  clave: string;
  exercise_id: string;
  nombre: string;
  imagen_url: string | null;
  series: Serie[];
};

export type EntrenoActivo = { inicio: number; ejercicios: EjercicioEntreno[] };

export function aNumero(texto: string) {
  const n = Number(texto.replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// Solo cuentan las series marcadas como hechas.
export function resumen(entreno: EntrenoActivo) {
  const hechas = entreno.ejercicios.flatMap((e) => e.series).filter((s) => s.hecha);
  return {
    series: hechas.length,
    volumen: hechas.reduce((total, s) => total + aNumero(s.peso) * aNumero(s.reps), 0),
  };
}

const nuevaClave = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// Una serie nueva copia el peso y las reps de la anterior.
const nuevaSerie = (anterior?: Serie): Serie => ({
  clave: nuevaClave(),
  peso: anterior?.peso ?? '',
  reps: anterior?.reps ?? '',
  hecha: false,
});

type Contexto = {
  entreno: EntrenoActivo | null;
  cargado: boolean;
  empezar: () => void;
  descartar: () => void;
  anadirEjercicios: (ejercicios: EjercicioResumen[]) => void;
  quitarEjercicio: (ejercicio: string) => void;
  anadirSerie: (ejercicio: string) => void;
  quitarSerie: (ejercicio: string, serie: string) => void;
  cambiarSerie: (ejercicio: string, serie: string, cambios: Partial<Serie>) => void;
};

const EntrenoContext = createContext<Contexto | null>(null);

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

  function cambiar(accion: (entreno: EntrenoActivo) => EntrenoActivo) {
    setEstado((actual) => (actual.entreno ? { ...actual, entreno: accion(actual.entreno) } : actual));
  }

  function cambiarEjercicio(clave: string, accion: (e: EjercicioEntreno) => EjercicioEntreno) {
    cambiar((entreno) => ({
      ...entreno,
      ejercicios: entreno.ejercicios.map((e) => (e.clave === clave ? accion(e) : e)),
    }));
  }

  const valor: Contexto = {
    entreno: cargado ? estado.entreno : null,
    cargado,
    empezar: () =>
      setEstado((actual) =>
        actual.entreno ? actual : { ...actual, entreno: { inicio: Date.now(), ejercicios: [] } }
      ),
    descartar: () => setEstado((actual) => ({ ...actual, entreno: null })),
    anadirEjercicios: (nuevos) =>
      cambiar((entreno) => ({
        ...entreno,
        ejercicios: [
          ...entreno.ejercicios,
          ...nuevos.map((e) => ({
            clave: nuevaClave(),
            exercise_id: e.id,
            nombre: e.nombre,
            imagen_url: e.imagen_url,
            series: [nuevaSerie()],
          })),
        ],
      })),
    quitarEjercicio: (clave) =>
      cambiar((entreno) => ({ ...entreno, ejercicios: entreno.ejercicios.filter((e) => e.clave !== clave) })),
    anadirSerie: (clave) =>
      cambiarEjercicio(clave, (e) => ({ ...e, series: [...e.series, nuevaSerie(e.series.at(-1))] })),
    quitarSerie: (clave, serie) =>
      cambiarEjercicio(clave, (e) => ({ ...e, series: e.series.filter((s) => s.clave !== serie) })),
    cambiarSerie: (clave, serie, cambios) =>
      cambiarEjercicio(clave, (e) => ({
        ...e,
        series: e.series.map((s) => (s.clave === serie ? { ...s, ...cambios } : s)),
      })),
  };

  return <EntrenoContext.Provider value={valor}>{children}</EntrenoContext.Provider>;
}

export function useEntreno() {
  const contexto = useContext(EntrenoContext);
  if (!contexto) throw new Error('useEntreno necesita EntrenoProvider');
  return contexto;
}
