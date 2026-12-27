import { crearAlmacen } from './almacen';
import { crearAcciones, type EjercicioEntreno, type EntrenoActivo } from './entreno';

// La rutina que se está creando o editando. Vive aquí (y no dentro de la pantalla del editor)
// porque el selector de ejercicios es otra pantalla y tiene que poder añadirle ejercicios.
// Reutiliza la forma de un entreno (EntrenoActivo) para poder usar los mismos bloques y acciones.
export type Borrador = {
  id: string | null; // null = rutina nueva
  nombre: string;
  notas: string;
  carpeta: string | null;
  dias: number[]; // días de la semana (1 = lunes ... 7 = domingo); vacía = sin día
  entreno: EntrenoActivo;
};

const vacio = (): Borrador => ({
  id: null,
  nombre: '',
  notas: '',
  carpeta: null,
  dias: [],
  entreno: { inicio: 0, ejercicios: [] },
});

const almacen = crearAlmacen(vacio);

export const useBorrador = almacen.usar;
export const leerBorrador = almacen.leer;

export function abrirBorrador(datos: Partial<Omit<Borrador, 'entreno'>> & { ejercicios?: EjercicioEntreno[] }) {
  const { ejercicios, ...resto } = datos;
  almacen.publicar({ ...vacio(), ...resto, entreno: { inicio: 0, ejercicios: ejercicios ?? [] } });
}

export function cambiarDatosBorrador(cambios: Partial<Pick<Borrador, 'nombre' | 'notas' | 'carpeta' | 'dias'>>) {
  almacen.publicar({ ...almacen.leer(), ...cambios });
}

// Las mismas acciones que el entreno (añadir series, mover ejercicios, superseries...) pero sobre el borrador.
export const accionesBorrador = crearAcciones((accion) =>
  almacen.publicar({ ...almacen.leer(), entreno: accion(almacen.leer().entreno) })
);
