// Récords de cada ejercicio. Este archivo es lógica pura (sin base de datos ni pantallas).
//
// - PR  = récord de peso: la serie con más peso que has hecho nunca en ese ejercicio.
// - REC = récord de tonelaje (en el código, "volumen"): la serie con más peso × reps que has hecho nunca.
// - 1RM estimado: lo máximo que podrías levantar una sola vez, calculado con la fórmula de Epley.
//
// Solo cuentan los ejercicios de peso y reps. Las series de calentamiento no cuentan.
// Hay que SUPERAR la marca anterior: igualarla no es récord.

// Si es true, la primera vez que haces un ejercicio ya cuenta como récord.
// Si es false, esa primera vez solo fija la marca de partida (sin medallas).
export const PRIMERA_VEZ_CUENTA = false;

// Por encima de estas repeticiones el 1RM estimado deja de ser fiable.
export const MAX_REPS_1RM = 12;

export type TipoSerieRecords = 'normal' | 'calentamiento' | 'dropset' | 'fallo';

export type SerieParaRecords = { peso: number; reps: number; tipo: TipoSerieRecords };

export type EjercicioParaRecords = {
  exercise_id: string;
  conPeso: boolean; // true solo si es un ejercicio de peso y reps
  series: SerieParaRecords[];
};

// Lo mismo que guarda la tabla personal_records.
export type Marcas = {
  mejor_peso: number | null;
  mejor_peso_set_id: string | null;
  mejor_volumen_serie: number | null;
  mejor_volumen_set_id: string | null;
  mejor_1rm_estimado: number | null;
};

export const SIN_MARCAS: Marcas = {
  mejor_peso: null,
  mejor_peso_set_id: null,
  mejor_volumen_serie: null,
  mejor_volumen_set_id: null,
  mejor_1rm_estimado: null,
};

// Dónde está una serie dentro del entreno que se está guardando.
export type Origen = { bloque: number; serie: number };

export type MarcasNuevas = {
  marcas: Marcas;
  // Si la mejor marca es de este entreno, de qué serie viene (su id se conoce al guardarla).
  pesoOrigen: Origen | null;
  volumenOrigen: Origen | null;
};

export type ResultadoRecords = {
  // Una lista por ejercicio del entreno, con una entrada por serie (mismo orden que la entrada).
  medallas: { es_pr: boolean; es_rec: boolean }[][];
  totalPr: number;
  totalRec: number;
  // Solo los ejercicios cuyas marcas han cambiado (o se han creado).
  actualizar: Map<string, MarcasNuevas>;
};

const redondear = (n: number) => Math.round(n * 100) / 100;

export function volumenSerie(peso: number, reps: number) {
  return redondear(peso * reps);
}

// Fórmula de Epley: peso × (1 + reps / 30). Con 1 repetición es el propio peso.
export function unRmEstimado(peso: number, reps: number): number | null {
  if (!(peso > 0) || !(reps >= 1) || reps > MAX_REPS_1RM) return null;
  return redondear(reps === 1 ? peso : peso * (1 + reps / 30));
}

export function cuentaParaRecords(serie: { peso: number; reps: number; tipo: TipoSerieRecords }) {
  return serie.tipo !== 'calentamiento' && serie.peso > 0 && serie.reps > 0;
}

type Candidata = { serie: number; peso: number; reps: number; volumen: number };

function candidatas(series: SerieParaRecords[]): Candidata[] {
  const lista: Candidata[] = [];
  series.forEach((s, serie) => {
    if (cuentaParaRecords(s)) lista.push({ serie, peso: s.peso, reps: s.reps, volumen: volumenSerie(s.peso, s.reps) });
  });
  return lista;
}

// La mejor serie según un criterio; en empate gana la primera.
function mejor(lista: Candidata[], mayor: (a: Candidata, b: Candidata) => boolean): Candidata | null {
  let elegida: Candidata | null = null;
  for (const c of lista) if (!elegida || mayor(c, elegida)) elegida = c;
  return elegida;
}

// Más peso; con el mismo peso, más repeticiones.
const masPeso = (a: Candidata, b: Candidata) => a.peso > b.peso || (a.peso === b.peso && a.reps > b.reps);
// Más volumen; con el mismo volumen, más peso.
const masVolumen = (a: Candidata, b: Candidata) =>
  a.volumen > b.volumen || (a.volumen === b.volumen && a.peso > b.peso);

// Decide qué series de un entreno son récord, comparándolas con las marcas anteriores.
// "previos" tiene las marcas de cada ejercicio ANTES de este entreno.
export function calcularRecords(
  ejercicios: EjercicioParaRecords[],
  previos: Map<string, Marcas>
): ResultadoRecords {
  // Si un mismo ejercicio sale dos veces en el entreno, el segundo se compara con el primero.
  const actuales = new Map<string, MarcasNuevas>();
  const resultado: ResultadoRecords = { medallas: [], totalPr: 0, totalRec: 0, actualizar: new Map() };

  ejercicios.forEach((ejercicio, bloque) => {
    const medallas = ejercicio.series.map(() => ({ es_pr: false, es_rec: false }));
    resultado.medallas.push(medallas);
    if (!ejercicio.conPeso) return;

    const lista = candidatas(ejercicio.series);
    if (lista.length === 0) return;

    const base: MarcasNuevas = actuales.get(ejercicio.exercise_id) ?? {
      marcas: { ...(previos.get(ejercicio.exercise_id) ?? SIN_MARCAS) },
      pesoOrigen: null,
      volumenOrigen: null,
    };
    const marcas = { ...base.marcas };
    let { pesoOrigen, volumenOrigen } = base;
    let cambiado = false;

    const hayHistorial = marcas.mejor_peso !== null || marcas.mejor_volumen_serie !== null;
    const damosMedalla = hayHistorial || PRIMERA_VEZ_CUENTA;

    const topPeso = mejor(lista, masPeso)!;
    if (topPeso.peso > (marcas.mejor_peso ?? 0)) {
      if (damosMedalla) {
        medallas[topPeso.serie].es_pr = true;
        resultado.totalPr++;
      }
      marcas.mejor_peso = topPeso.peso;
      marcas.mejor_peso_set_id = null;
      pesoOrigen = { bloque, serie: topPeso.serie };
      cambiado = true;
    }

    const topVolumen = mejor(lista, masVolumen)!;
    if (topVolumen.volumen > (marcas.mejor_volumen_serie ?? 0)) {
      if (damosMedalla) {
        medallas[topVolumen.serie].es_rec = true;
        resultado.totalRec++;
      }
      marcas.mejor_volumen_serie = topVolumen.volumen;
      marcas.mejor_volumen_set_id = null;
      volumenOrigen = { bloque, serie: topVolumen.serie };
      cambiado = true;
    }

    const mejorRm = Math.max(0, ...lista.map((c) => unRmEstimado(c.peso, c.reps) ?? 0));
    if (mejorRm > (marcas.mejor_1rm_estimado ?? 0)) {
      marcas.mejor_1rm_estimado = mejorRm;
      cambiado = true;
    }

    const nuevas = { marcas, pesoOrigen, volumenOrigen };
    actuales.set(ejercicio.exercise_id, nuevas);
    if (cambiado) resultado.actualizar.set(ejercicio.exercise_id, nuevas);
  });

  return resultado;
}

// Reconstruye las marcas de un ejercicio a partir de todas sus series guardadas.
// Se usa cuando no hay marcas guardadas (entrenos anteriores a esta fase) o tras borrar un entreno.
export function marcasDeHistorial(series: { id: string; peso: number; reps: number }[]): Marcas | null {
  const lista = series
    .filter((s) => cuentaParaRecords({ peso: s.peso, reps: s.reps, tipo: 'normal' }))
    .map((s, serie) => ({ ...s, serie, volumen: volumenSerie(s.peso, s.reps) }));
  if (lista.length === 0) return null;

  const topPeso = mejor(lista, masPeso)!;
  const topVolumen = mejor(lista, masVolumen)!;
  const rm = Math.max(0, ...lista.map((s) => unRmEstimado(s.peso, s.reps) ?? 0));
  return {
    mejor_peso: topPeso.peso,
    mejor_peso_set_id: lista[topPeso.serie].id,
    mejor_volumen_serie: topVolumen.volumen,
    mejor_volumen_set_id: lista[topVolumen.serie].id,
    mejor_1rm_estimado: rm > 0 ? rm : null,
  };
}

// ---------------------------------------------------------------------------------------------
// Reproducir el historial: se usa al editar o borrar un entreno antiguo.
// Las medallas de un entreno dependen de todos los anteriores, así que si cambia uno del pasado
// hay que volver a repasar, de más antiguo a más reciente, todos los entrenos de ese ejercicio.
// ---------------------------------------------------------------------------------------------

// Un ejercicio dentro de un entreno ya guardado.
export type BloqueGuardado = {
  id: string; // id del ejercicio dentro del entreno (solo para desempatar)
  inicio: string; // cuándo empezó el entreno (fecha ISO)
  orden: number; // posición del ejercicio dentro de ese entreno
  series: { id: string; orden: number; peso: number; reps: number; tipo: TipoSerieRecords }[];
};

export type Reproduccion = {
  // Medalla de cada serie, por id de serie. Las series que no cuentan no aparecen.
  medallas: Map<string, { es_pr: boolean; es_rec: boolean }>;
  // Las marcas con las que queda el ejercicio, o null si no hay ninguna serie válida.
  marcas: Marcas | null;
};

export function reproducirHistorial(exercise_id: string, bloques: BloqueGuardado[]): Reproduccion {
  const cronologico = [...bloques].sort(
    (a, b) => Date.parse(a.inicio) - Date.parse(b.inicio) || a.orden - b.orden || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );

  const medallas = new Map<string, { es_pr: boolean; es_rec: boolean }>();
  let marcas: Marcas | null = null;

  for (const bloque of cronologico) {
    const series = [...bloque.series].sort((a, b) => a.orden - b.orden);
    const previos = new Map<string, Marcas>();
    if (marcas) previos.set(exercise_id, marcas);

    const resultado = calcularRecords(
      [{ exercise_id, conPeso: true, series: series.map((s) => ({ peso: s.peso, reps: s.reps, tipo: s.tipo })) }],
      previos
    );
    series.forEach((s, i) => medallas.set(s.id, resultado.medallas[0][i]));

    const nuevas = resultado.actualizar.get(exercise_id);
    if (nuevas) {
      marcas = {
        ...nuevas.marcas,
        mejor_peso_set_id: nuevas.pesoOrigen ? series[nuevas.pesoOrigen.serie].id : nuevas.marcas.mejor_peso_set_id,
        mejor_volumen_set_id: nuevas.volumenOrigen
          ? series[nuevas.volumenOrigen.serie].id
          : nuevas.marcas.mejor_volumen_set_id,
      };
    }
  }
  return { medallas, marcas };
}
