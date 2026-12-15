import { useState } from 'react';
import { VistaSeriesPorMusculo } from '@/components/vista-series-musculo';
import type { OpcionRango } from '@/lib/estadisticas';
import { useEstadisticasRango } from '@/lib/estadisticas-rango';

export default function SeriesPorMusculoPantalla() {
  const [opcion, setOpcion] = useState<OpcionRango>('30d');
  const { datos, error, reintentar } = useEstadisticasRango(opcion);
  return <VistaSeriesPorMusculo opcion={opcion} onOpcion={setOpcion} datos={datos} error={error} onReintentar={reintentar} />;
}
