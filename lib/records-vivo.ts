// Récords mientras entrenas: qué series ya marcadas serían récord si guardaras el entreno ahora mismo.
// Usa las mismas cuentas que al guardar (lib/records.ts), así que lo que ves durante el entreno es lo que
// saldrá en el resumen. Lógica pura, sin pantallas ni base de datos.
import type { EjercicioEntreno } from './entreno';
import { calcularRecords, type Marcas } from './records';
import { aNumero } from './util-entreno';

export type MedallaSerie = { es_pr: boolean; es_rec: boolean };

// "marcas" son tus mejores marcas ANTES de este entreno. "cargados" son los ejercicios de los que ya se han
// podido leer: de los demás no se dice nada, para no dar por récord algo que no se ha comprobado.
export function medallasEnVivo(
  ejercicios: EjercicioEntreno[],
  marcas: Map<string, Marcas>,
  cargados: ReadonlySet<string>
): Map<string, MedallaSerie> {
  const bloques = ejercicios.map((e) => ({ ...e, series: e.series.filter((s) => s.hecha) }));
  const { medallas } = calcularRecords(
    bloques.map((e) => ({
      exercise_id: e.exercise_id,
      conPeso: e.tipo === 'peso_reps' && cargados.has(e.exercise_id),
      series: e.series.map((s) => ({ peso: aNumero(s.peso), reps: aNumero(s.reps), tipo: s.tipo })),
    })),
    marcas
  );

  const porSerie = new Map<string, MedallaSerie>();
  bloques.forEach((e, i) =>
    e.series.forEach((s, j) => {
      const medalla = medallas[i][j];
      if (medalla.es_pr || medalla.es_rec) porSerie.set(s.clave, medalla);
    })
  );
  return porSerie;
}
