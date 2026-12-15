import AsyncStorage from '@react-native-async-storage/async-storage';
import { crearAlmacen } from './almacen';
import { GENERALES_POR_DEFECTO, normalizarGenerales, type AjustesGenerales } from './ajustes-generales';
import { AJUSTES_POR_DEFECTO, normalizarAjustes, type AjustesProgresion } from './progresion';
import { fijarDescansoPorDefecto } from './util-entreno';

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

// ---------- Ajustes generales: descanso por defecto y vibración ----------

const CLAVE_GENERALES = 'ascent.ajustes.generales';

const almacenGenerales = crearAlmacen<AjustesGenerales>(() => GENERALES_POR_DEFECTO);
let generalesTocados = false;

function publicarGenerales(ajustes: AjustesGenerales) {
  fijarDescansoPorDefecto(ajustes.descanso);
  almacenGenerales.publicar(ajustes);
}

AsyncStorage.getItem(CLAVE_GENERALES)
  .then((texto) => {
    if (generalesTocados || !texto) return;
    try {
      publicarGenerales(normalizarGenerales(JSON.parse(texto)));
    } catch {
      // guardado roto: se queda con los valores por defecto
    }
  })
  .catch(() => {});

export const ajustesGenerales = almacenGenerales.leer;
export const useAjustesGenerales = almacenGenerales.usar;

export function cambiarAjustesGenerales(cambios: Partial<AjustesGenerales>) {
  generalesTocados = true;
  const nuevos = normalizarGenerales({ ...almacenGenerales.leer(), ...cambios });
  publicarGenerales(nuevos);
  AsyncStorage.setItem(CLAVE_GENERALES, JSON.stringify(nuevos)).catch(() => {});
}
