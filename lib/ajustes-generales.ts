// Ajustes generales de la app que se guardan en este móvil. Lógica pura (sin pantallas ni almacenamiento).
import { DESCANSO_POR_DEFECTO } from './util-entreno';

export type AjustesGenerales = {
  descanso: number; // segundos de descanso que se ponen a un ejercicio nuevo
  vibrar: boolean; // vibrar al acabar el descanso
  sonido: boolean; // pitido al acabar el descanso
  recordsAlMarcar: boolean; // true: el récord se ve al marcar la serie; false: solo al guardar el entreno
};

// Opciones del descanso por defecto (en segundos).
export const OPCIONES_DESCANSO = [60, 90, 120, 180];

export const GENERALES_POR_DEFECTO: AjustesGenerales = {
  descanso: DESCANSO_POR_DEFECTO,
  vibrar: true,
  sonido: true,
  recordsAlMarcar: false,
};

// Lo que haya guardado puede venir roto o de una versión anterior: se queda con lo válido.
export function normalizarGenerales(crudo: unknown): AjustesGenerales {
  const r = (crudo && typeof crudo === 'object' ? crudo : {}) as Record<string, unknown>;
  return {
    descanso:
      typeof r.descanso === 'number' && OPCIONES_DESCANSO.includes(r.descanso) ? r.descanso : GENERALES_POR_DEFECTO.descanso,
    vibrar: typeof r.vibrar === 'boolean' ? r.vibrar : GENERALES_POR_DEFECTO.vibrar,
    sonido: typeof r.sonido === 'boolean' ? r.sonido : GENERALES_POR_DEFECTO.sonido,
    recordsAlMarcar: typeof r.recordsAlMarcar === 'boolean' ? r.recordsAlMarcar : GENERALES_POR_DEFECTO.recordsAlMarcar,
  };
}

export function textoDescanso(segundos: number) {
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return s === 0 ? `${m} min` : `${m}:${String(s).padStart(2, '0')}`;
}
