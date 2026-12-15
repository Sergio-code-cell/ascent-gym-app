import { useSyncExternalStore } from 'react';
import { crearAcciones, type EjercicioEntreno, type EntrenoActivo } from './entreno';

// La rutina que se está creando o editando. Vive aquí (y no dentro de la pantalla del editor)
// porque el selector de ejercicios es otra pantalla y tiene que poder añadirle ejercicios.
// Reutiliza la forma de un entreno (EntrenoActivo) para poder usar los mismos bloques y acciones.
export type Borrador = {
  id: string | null; // null = rutina nueva
  nombre: string;
  notas: string;
  carpeta: string | null;
  entreno: EntrenoActivo;
};

const vacio = (): Borrador => ({
  id: null,
  nombre: '',
  notas: '',
  carpeta: null,
  entreno: { inicio: 0, ejercicios: [] },
});

let estado: Borrador = vacio();
const oyentes = new Set<() => void>();

function publicar(nuevo: Borrador) {
  estado = nuevo;
  oyentes.forEach((avisar) => avisar());
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

export function useBorrador() {
  return useSyncExternalStore(suscribir, () => estado);
}

export function abrirBorrador(datos: Partial<Omit<Borrador, 'entreno'>> & { ejercicios?: EjercicioEntreno[] }) {
  const { ejercicios, ...resto } = datos;
  publicar({ ...vacio(), ...resto, entreno: { inicio: 0, ejercicios: ejercicios ?? [] } });
}

export function cambiarDatosBorrador(cambios: Partial<Pick<Borrador, 'nombre' | 'notas' | 'carpeta'>>) {
  publicar({ ...estado, ...cambios });
}

// Las mismas acciones que el entreno (añadir series, mover ejercicios, superseries...) pero sobre el borrador.
export const accionesBorrador = crearAcciones((accion) => publicar({ ...estado, entreno: accion(estado.entreno) }));
