import { crearAlmacen } from './almacen';
import { crearAcciones, type EjercicioEntreno, type EntrenoActivo } from './entreno';
import type { Horario } from './horario-entreno';

// El entreno ya guardado que se está editando. Igual que el borrador de una rutina: vive fuera
// de la pantalla para que el selector de ejercicios pueda añadirle ejercicios.
export type BorradorEdicion = {
  id: string | null; // el entreno que se edita
  nombre: string;
  notas: string;
  horario: Horario; // fecha, hora de inicio y duración, tal como se escriben
  entreno: EntrenoActivo;
};

const SIN_HORARIO: Horario = { fecha: '', hora: '', minuto: '', durHoras: '', durMinutos: '' };

const vacio = (): BorradorEdicion => ({
  id: null,
  nombre: '',
  notas: '',
  horario: SIN_HORARIO,
  entreno: { inicio: 0, ejercicios: [] },
});

const almacen = crearAlmacen(vacio);

export const useBorradorEdicion = almacen.usar;

export function abrirEdicion(datos: {
  id: string;
  nombre: string;
  notas: string;
  horario: Horario;
  inicio: number;
  ejercicios: EjercicioEntreno[];
}) {
  const { ejercicios, inicio, ...resto } = datos;
  almacen.publicar({ ...vacio(), ...resto, entreno: { inicio, ejercicios } });
}

export function cambiarDatosEdicion(cambios: Partial<Pick<BorradorEdicion, 'nombre' | 'notas'>>) {
  almacen.publicar({ ...almacen.leer(), ...cambios });
}

// Parte siempre de lo último escrito, aunque se cambien dos campos seguidos antes de repintar.
export function cambiarHorarioEdicion(cambios: Partial<Horario>) {
  const actual = almacen.leer();
  almacen.publicar({ ...actual, horario: { ...actual.horario, ...cambios } });
}

export const accionesEdicion = crearAcciones((accion) =>
  almacen.publicar({ ...almacen.leer(), entreno: accion(almacen.leer().entreno) })
);
