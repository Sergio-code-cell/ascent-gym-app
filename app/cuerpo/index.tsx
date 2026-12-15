import { useFocusEffect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { VistaCuerpo } from '@/components/vista-cuerpo';
import type { Registro } from '@/lib/cuerpo';
import { cargarRegistros } from '@/lib/cuerpo-db';
import { mensajeError } from '@/lib/errores';

// Peso y medidas: gráfica de evolución, últimos valores y lista de registros.
export default function Cuerpo() {
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intento, setIntento] = useState(0);
  const [hoy, setHoy] = useState(() => new Date());

  // Se recarga al volver de crear o editar un registro. Si ya había datos se dejan en pantalla mientras tanto.
  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      setHoy(new Date()); // por si la app lleva abierta desde ayer
      cargarRegistros()
        .then((lista) => {
          if (!vigente) return;
          setRegistros(lista);
          setError(null);
        })
        .catch((e) => vigente && setError(mensajeError(e)));
      return () => {
        vigente = false;
      };
    }, [intento])
  );

  return (
    <VistaCuerpo
      registros={registros}
      error={error}
      hoy={hoy}
      onReintentar={() => {
        setError(null);
        setIntento((n) => n + 1);
      }}
      onNuevo={() => router.push('/cuerpo/registro')}
      onAbrir={(id) => router.push({ pathname: '/cuerpo/registro', params: { id } })}
    />
  );
}
