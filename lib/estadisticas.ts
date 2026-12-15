// Estadísticas de tus entrenos. Este archivo es lógica pura (sin base de datos ni pantallas).
//
// Regla: las series de calentamiento y las que no se completaron no cuentan para nada
// (igual que en los récords). Solo los ejercicios de peso y reps suman volumen.
import type { TipoEjercicio } from './ejercicios';
import { unRmEstimado } from './records';

export type SerieEst = {
  peso_kg: number | null;
  reps: number | null;
  duracion_s?: number | null;
  distancia_m?: number | null;
  tipo_serie: string;
  completada: boolean;
};

export type EjercicioEst = { musculo: string | null; tipo: TipoEjercicio; series: SerieEst[] };

export type EntrenoEst = {
  id: string;
  inicio: string; // fecha ISO
  fin: string | null;
  num_records: number;
  ejercicios: EjercicioEst[];
};

export const cuentaSerie = (s: SerieEst) => s.completada && s.tipo_serie !== 'calentamiento';

const redondear = (n: number) => Math.round(n * 100) / 100;

function volumenSerie(tipo: TipoEjercicio, s: SerieEst) {
  return tipo === 'peso_reps' ? (s.peso_kg ?? 0) * (s.reps ?? 0) : 0;
}

// ---------------------------------------------------------------------------------------------
// Totales
// ---------------------------------------------------------------------------------------------

export type Totales = { entrenos: number; segundos: number; volumen: number; series: number; records: number };

export const SIN_TOTALES: Totales = { entrenos: 0, segundos: 0, volumen: 0, series: 0, records: 0 };

export type Metrica = 'volumen' | 'series' | 'tiempo' | 'entrenos';

export function totales(entrenos: EntrenoEst[]): Totales {
  const t = { ...SIN_TOTALES };
  for (const e of entrenos) {
    t.entrenos++;
    t.records += e.num_records;
    if (e.fin) t.segundos += Math.max(0, (Date.parse(e.fin) - Date.parse(e.inicio)) / 1000);
    for (const ej of e.ejercicios) {
      for (const s of ej.series) {
        if (!cuentaSerie(s)) continue;
        t.series++;
        t.volumen += volumenSerie(ej.tipo, s);
      }
    }
  }
  t.volumen = redondear(t.volumen);
  return t;
}

export function valorMetrica(t: Totales, metrica: Metrica) {
  return metrica === 'volumen' ? t.volumen : metrica === 'series' ? t.series : metrica === 'tiempo' ? t.segundos : t.entrenos;
}

// Cambio porcentual respecto al periodo anterior. null si antes no había nada con lo que comparar.
export function variacion(actual: number, anterior: number): number | null {
  if (!(anterior > 0)) return null;
  return Math.round(((actual - anterior) / anterior) * 100);
}

// ---------------------------------------------------------------------------------------------
// Periodos: semana (lunes a domingo), mes y año. Siempre en la hora del móvil.
// ---------------------------------------------------------------------------------------------

export type Periodo = 'semana' | 'mes' | 'anio';
export type Rango = { desde: Date; hasta: Date }; // "hasta" no está incluido

const DIA_MS = 86400000;

export const inicioDia = (f: Date) => new Date(f.getFullYear(), f.getMonth(), f.getDate());

// "desplazamiento" 0 = el periodo de hoy, -1 = el anterior, etc.
// Se construyen las fechas con el calendario (no sumando milisegundos) para que los cambios de hora no estropeen nada.
export function rangoPeriodo(periodo: Periodo, referencia: Date, desplazamiento = 0): Rango {
  const a = referencia.getFullYear();
  const m = referencia.getMonth();
  const d = referencia.getDate();
  if (periodo === 'semana') {
    const lunes = d - ((referencia.getDay() + 6) % 7) + 7 * desplazamiento;
    return { desde: new Date(a, m, lunes), hasta: new Date(a, m, lunes + 7) };
  }
  if (periodo === 'mes') {
    return { desde: new Date(a, m + desplazamiento, 1), hasta: new Date(a, m + desplazamiento + 1, 1) };
  }
  return { desde: new Date(a + desplazamiento, 0, 1), hasta: new Date(a + desplazamiento + 1, 0, 1) };
}

export type Cubo = { etiqueta: string; titulo: string; desde: Date; hasta: Date };

const LETRAS_SEMANA = 'LMXJVSD';
const LETRAS_ANIO = 'EFMAMJJASOND';

const sinPunto = (t: string) => t.replace(/\./g, '');
const mayusculaInicial = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

// Las barras de una gráfica: 7 días en una semana, un día cada barra en un mes, 12 meses en un año.
export function cubos(periodo: Periodo, rango: Rango): Cubo[] {
  const a = rango.desde.getFullYear();
  const m = rango.desde.getMonth();
  const d = rango.desde.getDate();
  const lista: Cubo[] = [];

  if (periodo === 'anio') {
    for (let i = 0; i < 12; i++) {
      const desde = new Date(a, i, 1);
      lista.push({
        etiqueta: LETRAS_ANIO[i],
        titulo: mayusculaInicial(desde.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' })),
        desde,
        hasta: new Date(a, i + 1, 1),
      });
    }
    return lista;
  }

  const dias = periodo === 'semana' ? 7 : new Date(a, m + 1, 0).getDate();
  for (let i = 0; i < dias; i++) {
    const desde = new Date(a, m, d + i);
    const dia = desde.getDate();
    lista.push({
      etiqueta: periodo === 'semana' ? LETRAS_SEMANA[i] : dia === 1 || dia % 5 === 0 ? String(dia) : '',
      titulo: mayusculaInicial(sinPunto(desde.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }))),
      desde,
      hasta: new Date(a, m, d + i + 1),
    });
  }
  return lista;
}

// En qué barra cae una fecha, o -1 si queda fuera del periodo.
function indiceCubo(periodo: Periodo, rango: Rango, fecha: Date, total: number) {
  const t = fecha.getTime();
  if (t < rango.desde.getTime() || t >= rango.hasta.getTime()) return -1;
  const i = periodo === 'anio' ? fecha.getMonth() : Math.round((inicioDia(fecha).getTime() - rango.desde.getTime()) / DIA_MS);
  return i >= 0 && i < total ? i : -1;
}

// Los totales de cada barra de la gráfica.
export function totalesPorCubo(entrenos: EntrenoEst[], periodo: Periodo, rango: Rango): Totales[] {
  const lista = cubos(periodo, rango);
  const grupos: EntrenoEst[][] = lista.map(() => []);
  for (const e of entrenos) {
    const i = indiceCubo(periodo, rango, new Date(e.inicio), lista.length);
    if (i >= 0) grupos[i].push(e);
  }
  return grupos.map(totales);
}

// Los entrenos que empezaron dentro de un rango.
export function enRango(entrenos: EntrenoEst[], rango: Rango) {
  return entrenos.filter((e) => {
    const t = Date.parse(e.inicio);
    return t >= rango.desde.getTime() && t < rango.hasta.getTime();
  });
}

export function etiquetaRango(periodo: Periodo, rango: Rango) {
  if (periodo === 'anio') return String(rango.desde.getFullYear());
  if (periodo === 'mes') return mayusculaInicial(rango.desde.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }));
  const ultimo = new Date(rango.hasta.getFullYear(), rango.hasta.getMonth(), rango.hasta.getDate() - 1);
  const mismoMes = rango.desde.getMonth() === ultimo.getMonth();
  const corto = (f: Date) => sinPunto(f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));
  const inicio = mismoMes ? String(rango.desde.getDate()) : corto(rango.desde);
  return `${inicio} – ${corto(ultimo)} ${ultimo.getFullYear()}`;
}

// Si el periodo aún no ha terminado (por ejemplo, estamos a miércoles), compararlo con la semana
// anterior entera no es justo. Se compara con la parte equivalente: el mismo tramo desde su comienzo.
// Para un periodo ya terminado se compara con el anterior completo.
export function periodoComparable(periodo: Periodo, hoy: Date, actual: Rango, anterior: Rango): Rango {
  if (hoy.getTime() >= actual.hasta.getTime() || hoy.getTime() < actual.desde.getTime()) return anterior;
  const a = anterior.desde.getFullYear();
  const m = anterior.desde.getMonth();
  const d = anterior.desde.getDate();
  let corte: Date;
  if (periodo === 'anio') {
    corte = new Date(a, hoy.getMonth(), hoy.getDate() + 1); // hasta el mismo día del año anterior
  } else {
    const transcurridos = Math.round((inicioDia(hoy).getTime() - actual.desde.getTime()) / DIA_MS);
    corte = new Date(a, m, d + transcurridos + 1); // hasta el mismo día de la semana o del mes anterior, incluido
  }
  return { desde: anterior.desde, hasta: corte.getTime() < anterior.hasta.getTime() ? corte : anterior.hasta };
}

// Cómo se escribe la comparación: "… frente a la semana anterior".
export const FRENTE_A: Record<Periodo, { completo: string; parcial: string }> = {
  semana: { completo: 'a la semana anterior', parcial: 'a los mismos días de la semana anterior' },
  mes: { completo: 'al mes anterior', parcial: 'a los mismos días del mes anterior' },
  anio: { completo: 'al año anterior', parcial: 'al mismo tramo del año anterior' },
};

// ---------------------------------------------------------------------------------------------
// Por músculo
// ---------------------------------------------------------------------------------------------

export type DatosMusculo = { musculo: string; series: number; volumen: number };

// Series y volumen de cada músculo principal, de más a menos series.
export function porMusculo(entrenos: EntrenoEst[]): DatosMusculo[] {
  const mapa = new Map<string, DatosMusculo>();
  for (const e of entrenos) {
    for (const ej of e.ejercicios) {
      const musculo = ej.musculo ?? 'otros';
      for (const s of ej.series) {
        if (!cuentaSerie(s)) continue;
        const dato = mapa.get(musculo) ?? { musculo, series: 0, volumen: 0 };
        dato.series++;
        dato.volumen += volumenSerie(ej.tipo, s);
        mapa.set(musculo, dato);
      }
    }
  }
  return [...mapa.values()]
    .map((d) => ({ ...d, volumen: redondear(d.volumen) }))
    .sort((a, b) => b.series - a.series || b.volumen - a.volumen || a.musculo.localeCompare(b.musculo));
}

// ---------------------------------------------------------------------------------------------
// Textos
// ---------------------------------------------------------------------------------------------

export function duracionTexto(segundos: number) {
  const min = Math.round(segundos / 60);
  if (min >= 6000) return `${Math.round(min / 60)} h`; // 100 horas o más: sin minutos, para que quepa
  return min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
}

export const numeroTexto = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 1 });

export function textoMetrica(valor: number, metrica: Metrica) {
  if (metrica === 'volumen') return `${numeroTexto(valor)} kg`;
  if (metrica === 'tiempo') return duracionTexto(valor);
  return numeroTexto(valor);
}

// ---------------------------------------------------------------------------------------------
// Progreso de un ejercicio, sesión a sesión
// ---------------------------------------------------------------------------------------------

export type SesionEjercicio = { inicio: string; series: SerieEst[] };

export type MetricaProgreso = {
  clave: string;
  texto: string;
  unidad: string;
  // El valor de la sesión, o null si no hay datos para calcularlo.
  valor: (series: SerieEst[]) => number | null;
};

const validas = (series: SerieEst[]) => series.filter(cuentaSerie);
const maximo = (valores: number[]) => (valores.length > 0 ? Math.max(...valores) : null);
const suma = (valores: number[]) => (valores.length > 0 ? redondear(valores.reduce((a, b) => a + b, 0)) : null);
const positivos = (valores: (number | null | undefined)[]) => valores.filter((v): v is number => v != null && v > 0);

export function metricasProgreso(tipo: TipoEjercicio): MetricaProgreso[] {
  switch (tipo) {
    case 'peso_reps':
      return [
        {
          clave: 'peso',
          texto: 'Peso máximo',
          unidad: 'kg',
          valor: (series) => maximo(positivos(validas(series).filter((s) => (s.reps ?? 0) > 0).map((s) => s.peso_kg))),
        },
        {
          clave: 'rm',
          texto: '1RM estimado',
          unidad: 'kg',
          valor: (series) =>
            maximo(positivos(validas(series).map((s) => unRmEstimado(s.peso_kg ?? 0, s.reps ?? 0)))),
        },
        {
          clave: 'volumen',
          texto: 'Volumen',
          unidad: 'kg',
          valor: (series) => suma(positivos(validas(series).map((s) => (s.peso_kg ?? 0) * (s.reps ?? 0)))),
        },
      ];
    case 'reps':
      return [
        { clave: 'repsMax', texto: 'Máximo en una serie', unidad: 'reps', valor: (s) => maximo(positivos(validas(s).map((x) => x.reps))) },
        { clave: 'repsTotal', texto: 'Repeticiones totales', unidad: 'reps', valor: (s) => suma(positivos(validas(s).map((x) => x.reps))) },
      ];
    case 'tiempo':
      return [
        { clave: 'tiempoMax', texto: 'Tiempo máximo', unidad: 's', valor: (s) => maximo(positivos(validas(s).map((x) => x.duracion_s))) },
        { clave: 'tiempoTotal', texto: 'Tiempo total', unidad: 's', valor: (s) => suma(positivos(validas(s).map((x) => x.duracion_s))) },
      ];
    case 'distancia_tiempo':
      return [
        { clave: 'distMax', texto: 'Distancia máxima', unidad: 'm', valor: (s) => maximo(positivos(validas(s).map((x) => x.distancia_m))) },
        { clave: 'distTotal', texto: 'Distancia total', unidad: 'm', valor: (s) => suma(positivos(validas(s).map((x) => x.distancia_m))) },
      ];
  }
}

export type PuntoProgreso = { x: number; y: number; inicio: string };

// Un punto por sesión, de más antigua a más reciente. "desde" deja fuera lo anterior a esa fecha.
export function puntosProgreso(sesiones: SesionEjercicio[], metrica: MetricaProgreso, desde?: Date): PuntoProgreso[] {
  const puntos: PuntoProgreso[] = [];
  for (const sesion of sesiones) {
    const x = Date.parse(sesion.inicio);
    if (desde && x < desde.getTime()) continue;
    const y = metrica.valor(sesion.series);
    if (y != null) puntos.push({ x, y, inicio: sesion.inicio });
  }
  return puntos.sort((a, b) => a.x - b.x);
}
