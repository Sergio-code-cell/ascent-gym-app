import AsyncStorage from '@react-native-async-storage/async-storage';
import { crearAlmacen } from './almacen';
import { AJUSTES_POR_DEFECTO, normalizarAjustes, type AjustesProgresion } from './progresion';

// Ajustes de la app que se guardan en este móvil (no en la cuenta).
const CLAVE = 'ascent.ajustes.progresion';

const almacen = crearAlmacen<AjustesProgresion>(() => AJUSTES_POR_DEFECTO);
let tocados = false; // si el usuario ya cambió algo, no se pisa con lo que llegue de disco

AsyncStorage.getItem(CLAVE)
  .then((texto) => {
    if (tocados || !texto) return;
    try {
      almacen.publicar(normalizarAjustes(JSON.parse(texto)));
    } catch {
      // guardado roto: se queda con los valores por defecto
    }
  })
  .catch(() => {});

export const ajustesProgresion = almacen.leer;
export const useAjustesProgresion = almacen.usar;

export function cambiarAjustesProgresion(cambios: Partial<AjustesProgresion>) {
  tocados = true;
  const nuevos = normalizarAjustes({ ...almacen.leer(), ...cambios });
  almacen.publicar(nuevos);
  AsyncStorage.setItem(CLAVE, JSON.stringify(nuevos)).catch(() => {});
}
