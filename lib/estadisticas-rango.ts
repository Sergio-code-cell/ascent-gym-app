import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { enRango, rangoAnteriorIgual, rangoReciente, type EntrenoEst, type OpcionRango, type Rango } from './estadisticas';
import { cargarEntrenosEst, primerEntreno } from './estadisticas-db';
import { mensajeError } from './errores';

export type DatosRango = {
  opcion: OpcionRango;
  rango: Rango;
  anteriorRango: Rango | null; // null en "Todo": no hay nada antes con lo que comparar
  actual: EntrenoEst[];
  anterior: EntrenoEst[];
};

// Carga los entrenos de un rango reciente ("últimos 30 días"…) y los del tramo anterior de la misma duración.
// Se vuelve a cargar cada vez que se entra en la pantalla. "datos" es null mientras carga o si el rango acaba de cambiar.
export function useEstadisticasRango(opcion: OpcionRango, amigo?: string) {
  const [datos, setDatos] = useState<DatosRango | null>(null);
  const [error, setError] = useState<string | null>(null);
  const peticion = useRef(0);

  const cargar = useCallback(async () => {
    const numero = ++peticion.current;
    setError(null);
    try {
      const ahora = new Date();
      const primero = opcion === 'todo' ? await primerEntreno(amigo) : null;
      const rango = rangoReciente(opcion, ahora, primero ?? undefined);
      const anteriorRango = rangoAnteriorIgual(opcion, rango);
      const todos = await cargarEntrenosEst(anteriorRango ? anteriorRango.desde : rango.desde, rango.hasta, amigo);
      if (numero !== peticion.current) return; // ya se pidió otro rango
      setDatos({
        opcion,
        rango,
        anteriorRango,
        actual: enRango(todos, rango),
        anterior: anteriorRango ? enRango(todos, anteriorRango) : [],
      });
    } catch (e: any) {
      if (numero === peticion.current) setError(mensajeError(e));
    }
  }, [opcion, amigo]);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  return { datos: datos && datos.opcion === opcion ? datos : null, error, reintentar: cargar };
}
