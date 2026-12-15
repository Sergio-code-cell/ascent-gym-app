import { useSyncExternalStore } from 'react';

// Un pequeño almacén de datos fuera de las pantallas. Sirve para guardar un borrador que
// varias pantallas necesitan a la vez (por ejemplo el editor y el selector de ejercicios).
export function crearAlmacen<T>(inicial: () => T) {
  let estado = inicial();
  const oyentes = new Set<() => void>();

  const suscribir = (oyente: () => void) => {
    oyentes.add(oyente);
    return () => {
      oyentes.delete(oyente);
    };
  };

  return {
    leer: () => estado,
    publicar(nuevo: T) {
      estado = nuevo;
      oyentes.forEach((avisar) => avisar());
    },
    usar: () => useSyncExternalStore(suscribir, () => estado),
  };
}
