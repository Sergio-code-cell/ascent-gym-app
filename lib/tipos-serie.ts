// Los tipos de una serie y su lado, con el texto y el color con que se enseñan. Sin pantallas ni base de datos.
import type { Serie } from './entreno';
import type { SerieGuardada } from './historial';
import { colors } from './theme';

export type TipoSerie = 'normal' | 'calentamiento' | 'dropset' | 'fallo';

// En las series normales se enseña su número en lugar de una letra (como en Hevy).
export const TIPOS_SERIE: { valor: TipoSerie; nombre: string; letra: string | null; color: string }[] = [
  { valor: 'normal', nombre: 'Normal', letra: null, color: colors.text },
  { valor: 'calentamiento', nombre: 'Calentamiento', letra: 'W', color: colors.pr },
  { valor: 'dropset', nombre: 'Dropset', letra: 'D', color: colors.dropset },
  { valor: 'fallo', nombre: 'Fallo', letra: 'F', color: colors.danger },
];
export const tipoSerie = (tipo: TipoSerie) => TIPOS_SERIE.find((t) => t.valor === tipo) ?? TIPOS_SERIE[0];

// En los ejercicios a una mano o a una pierna, el lado con que se hace la serie. Sin lado = con los dos.
// Va aparte del tipo: una serie puede ser, por ejemplo, de calentamiento y del lado izquierdo.
export type Lado = 'izquierda' | 'derecha';
export const LADO_CORTO: Record<Lado, string> = { izquierda: 'Izq', derecha: 'Der' };
export const ladoContrario = (lado: Lado): Lado => (lado === 'izquierda' ? 'derecha' : 'izquierda');

// La serie de la última vez con la que se compara la serie "i": la que ocupaba el mismo puesto en su mismo lado.
export function serieAnterior(series: Pick<Serie, 'lado'>[], i: number, previas: SerieGuardada[]): SerieGuardada | undefined {
  const lado = series[i].lado;
  if (!lado) return previas[i];
  const antes = series.slice(0, i);
  const puesto = antes.filter((s) => s.lado === lado).length;
  const delMismoLado = previas.filter((p) => p.lado === lado);
  if (delMismoLado.length > 0) return delMismoLado[puesto];
  // La última vez no se apuntó el lado: cada pareja izquierda + derecha se compara con una sola serie.
  if (previas.some((p) => p.lado)) return undefined;
  return previas[antes.filter((s) => !s.lado).length + puesto];
}
