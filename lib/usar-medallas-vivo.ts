import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './auth';
import type { EjercicioEntreno } from './entreno';
import type { Marcas } from './records';
import { cargarMarcas } from './records-db';
import { medallasEnVivo, type MedallaSerie } from './records-vivo';

const NINGUNA: Map<string, MedallaSerie> = new Map();
const SIN_EJERCICIOS: EjercicioEntreno[] = [];

// Las series del entreno en curso que son récord. Lee tus marcas una vez por ejercicio y luego
// recalcula en el móvil con cada cambio. Si no hay conexión no marca nada: los récords salen al guardar.
export function useMedallasEnVivo(ejercicios: EjercicioEntreno[] = SIN_EJERCICIOS, activo: boolean) {
  const usuario = useAuth().session?.user.id ?? null;
  const [datos, setDatos] = useState<{ marcas: Map<string, Marcas>; cargados: Set<string> }>(() => ({
    marcas: new Map(),
    cargados: new Set(),
  }));
  const pedidos = useRef(new Set<string>()); // ya leídos o leyéndose, para no pedirlos dos veces

  const ids = [...new Set(ejercicios.filter((e) => e.tipo === 'peso_reps').map((e) => e.exercise_id))].sort().join(',');

  useEffect(() => {
    if (!activo || !usuario || !ids) return;
    const faltan = ids.split(',').filter((id) => !pedidos.current.has(id));
    if (faltan.length === 0) return;
    faltan.forEach((id) => pedidos.current.add(id));
    cargarMarcas(usuario, faltan)
      .then((nuevas) =>
        setDatos((d) => ({ marcas: new Map([...d.marcas, ...nuevas]), cargados: new Set([...d.cargados, ...faltan]) }))
      )
      .catch(() => faltan.forEach((id) => pedidos.current.delete(id))); // se reintenta al añadir otro ejercicio o al volver a abrir el entreno
  }, [activo, usuario, ids]);

  return useMemo(
    () => (activo ? medallasEnVivo(ejercicios, datos.marcas, datos.cargados) : NINGUNA),
    [activo, ejercicios, datos]
  );
}
