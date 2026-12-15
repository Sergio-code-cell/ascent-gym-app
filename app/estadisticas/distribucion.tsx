import { useState } from 'react';
import { VistaDistribucion } from '@/components/vista-distribucion';
import type { OpcionRango } from '@/lib/estadisticas';
import { useEstadisticasRango } from '@/lib/estadisticas-rango';

export default function DistribucionPantalla() {
  const [opcion, setOpcion] = useState<OpcionRango>('30d');
  const { datos, error, reintentar } = useEstadisticasRango(opcion);
  return <VistaDistribucion opcion={opcion} onOpcion={setOpcion} datos={datos} error={error} onReintentar={reintentar} />;
}
