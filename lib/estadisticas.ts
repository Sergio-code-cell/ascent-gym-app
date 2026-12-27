// Estadísticas de tus entrenos. Este archivo es lógica pura (sin base de datos ni pantallas).
//
// Regla: las series de calentamiento y las que no se completaron no cuentan para nada
// (igual que en los récords). Solo los ejercicios de peso y reps suman volumen.
import type { TipoEjercicio } from './ejercicios';
import { GRUPOS, grupoDe, pesosDeEjercicio, type Grupo } from './musculos';
import { unRmEstimado } from './records';

export type SerieEst = {
  peso_kg: number | null;
  reps: number | null;
  duracion_s?: number | null;
  distancia_m?: number | null;
  tipo_serie: string;
  completada: boolean;
};

export type EjercicioEst = {
  musculo: string | null;
  secundarios?: string[]; // músculos secundarios; cada uno cuenta la mitad que el principal
  tipo: TipoEjercicio;
  series: SerieEst[];
};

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

// Series y volumen de cada músculo, de más a menos series. Los músculos secundarios cuentan la mitad
// (por eso las series pueden tener decimales). Los nombres del catálogo se unifican (pecho = pectorales).
export function porMusculo(entrenos: EntrenoEst[]): DatosMusculo[] {
  const mapa = new Map<string, DatosMusculo>();
  for (const e of entrenos) {
    for (const ej of e.ejercicios) {
      const validas = ej.series.filter(cuentaSerie);
      if (validas.length === 0) continue;
      const volumen = validas.reduce((n, s) => n + volumenSerie(ej.tipo, s), 0);
      for (const [musculo, peso] of pesosDeEjercicio(ej.musculo, ej.secundarios)) {
        const dato = mapa.get(musculo) ?? { musculo, series: 0, volumen: 0 };
        dato.series += validas.length * peso;
        dato.volumen += volumen * peso;
        mapa.set(musculo, dato);
      }
    }
  }
  return [...mapa.values()]
    .map((d) => ({ ...d, series: redondear(d.series), volumen: redondear(d.volumen) }))
    .sort((a, b) => b.series - a.series || b.volumen - a.volumen || a.musculo.localeCompare(b.musculo));
}

// Series de cada grupo muscular (para el gráfico de radar). Cardio y otros sin grupo no cuentan.
export function distribucionPorGrupo(entrenos: EntrenoEst[]): Record<Grupo, number> {
  const resultado = Object.fromEntries(GRUPOS.map((g) => [g, 0])) as Record<Grupo, number>;
  for (const d of porMusculo(entrenos)) {
    const grupo = grupoDe(d.musculo);
    if (grupo) resultado[grupo] += d.series;
  }
  for (const g of GRUPOS) resultado[g] = redondear(resultado[g]);
  return resultado;
}

// ---------------------------------------------------------------------------------------------
// Rangos "últimos N días / meses" y su periodo anterior
// ---------------------------------------------------------------------------------------------

export type OpcionRango = '7d' | '30d' | '3m' | '6m' | '1a' | 'todo';

export const OPCIONES_RANGO: { valor: OpcionRango; texto: string }[] = [
  { valor: '7d', texto: 'Últimos 7 días' },
  { valor: '30d', texto: 'Últimos 30 días' },
  { valor: '3m', texto: 'Últimos 3 meses' },
  { valor: '6m', texto: 'Últimos 6 meses' },
  { valor: '1a', texto: 'Último año' },
  { valor: 'todo', texto: 'Todo' },
];

// Cuánto se retrocede: días o meses.
const RETROCESO: Record<Exclude<OpcionRango, 'todo'>, { dias?: number; meses?: number }> = {
  '7d': { dias: 7 },
  '30d': { dias: 30 },
  '3m': { meses: 3 },
  '6m': { meses: 6 },
  '1a': { meses: 12 },
};

// Se resta con el calendario. Si el mes de destino es más corto (31 de mayo - 3 meses), se queda en su último día.
function retroceder(fecha: Date, r: { dias?: number; meses?: number }) {
  const mes = fecha.getMonth() - (r.meses ?? 0);
  const ultimoDia = new Date(fecha.getFullYear(), mes + 1, 0).getDate();
  return new Date(fecha.getFullYear(), mes, Math.min(fecha.getDate(), ultimoDia) - (r.dias ?? 0));
}

// Hasta el final de hoy. "primero" es la fecha del primer entreno, para la opción "Todo".
export function rangoReciente(opcion: OpcionRango, hoy: Date, primero?: Date): Rango {
  const hasta = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + 1);
  if (opcion === 'todo') return { desde: primero ? inicioDia(primero) : inicioDia(hoy), hasta };
  const { dias, meses } = RETROCESO[opcion];
  // 7 días = hoy y los 6 anteriores
  return { desde: retroceder(hasta, { dias, meses }), hasta };
}

// El tramo de la misma duración justo antes. "Todo" no tiene anterior.
export function rangoAnteriorIgual(opcion: OpcionRango, rango: Rango): Rango | null {
  if (opcion === 'todo') return null;
  return { desde: retroceder(rango.desde, RETROCESO[opcion]), hasta: rango.desde };
}

// "15 nov - 15 dic": el último día incluido.
export function etiquetaTramo(rango: Rango) {
  const corto = (f: Date) => sinPunto(f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));
  const ultimo = new Date(rango.hasta.getFullYear(), rango.hasta.getMonth(), rango.hasta.getDate() - 1);
  return `${corto(rango.desde)} - ${corto(ultimo)}`;
}

// ---------------------------------------------------------------------------------------------
// Series por músculo a lo largo del tiempo
// ---------------------------------------------------------------------------------------------

export type Granularidad = 'dia' | 'semana' | 'mes';

export const GRANULARIDADES: { valor: Granularidad; texto: string }[] = [
  { valor: 'dia', texto: 'Día' },
  { valor: 'semana', texto: 'Semana' },
  { valor: 'mes', texto: 'Mes' },
];

// Con qué detalle tiene sentido ver cada rango (7 días de golpe en meses no se vería nada, y al revés).
export function granularidadesPara(opcion: OpcionRango): Granularidad[] {
  if (opcion === '7d') return ['dia'];
  if (opcion === '30d') return ['dia', 'semana'];
  if (opcion === '3m') return ['dia', 'semana', 'mes'];
  return ['semana', 'mes'];
}

export type PuntoTiempo = { desde: Date; hasta: Date; etiqueta: string };

const etiquetaFecha = (f: Date) => sinPunto(f.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));

// Los puntos de la gráfica: un día, una semana (lunes a domingo) o un mes cada uno.
export function puntosTiempo(gran: Granularidad, rango: Rango): PuntoTiempo[] {
  const lista: PuntoTiempo[] = [];
  const a = rango.desde.getFullYear();
  const m = rango.desde.getMonth();
  const d = rango.desde.getDate();

  if (gran === 'mes') {
    for (let i = 0; new Date(a, m + i, 1).getTime() < rango.hasta.getTime(); i++) {
      const desde = new Date(a, m + i, 1);
      lista.push({ desde, hasta: new Date(a, m + i + 1, 1), etiqueta: sinPunto(desde.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' })) });
    }
    return lista;
  }

  // Las semanas empiezan en lunes, así que la primera puede empezar antes del rango.
  const inicio = gran === 'semana' ? d - ((rango.desde.getDay() + 6) % 7) : d;
  const paso = gran === 'semana' ? 7 : 1;
  for (let i = 0; new Date(a, m, inicio + i * paso).getTime() < rango.hasta.getTime(); i++) {
    const desde = new Date(a, m, inicio + i * paso);
    lista.push({ desde, hasta: new Date(a, m, inicio + (i + 1) * paso), etiqueta: etiquetaFecha(desde) });
  }
  return lista;
}

function indicePunto(gran: Granularidad, puntos: PuntoTiempo[], fecha: Date) {
  const primero = puntos[0].desde;
  if (gran === 'mes') return (fecha.getFullYear() - primero.getFullYear()) * 12 + fecha.getMonth() - primero.getMonth();
  const dias = Math.round((inicioDia(fecha).getTime() - inicioDia(primero).getTime()) / DIA_MS);
  return gran === 'semana' ? Math.floor(dias / 7) : dias;
}

export type SerieMusculo = { musculo: string; total: number; valores: number[] };

// Series de cada músculo en cada punto del tiempo, ordenadas de más a menos series en total.
export function seriesPorMusculoEnTiempo(entrenos: EntrenoEst[], gran: Granularidad, rango: Rango) {
  const puntos = puntosTiempo(gran, rango);
  const mapa = new Map<string, number[]>();
  if (puntos.length > 0) {
    for (const e of entrenos) {
      // La primera y la última semana (o mes) pueden sobresalir del rango: solo cuenta lo que cae dentro.
      const t = Date.parse(e.inicio);
      if (t < rango.desde.getTime() || t >= rango.hasta.getTime()) continue;
      const i = indicePunto(gran, puntos, new Date(e.inicio));
      if (i < 0 || i >= puntos.length) continue;
      for (const ej of e.ejercicios) {
        const n = ej.series.filter(cuentaSerie).length;
        if (n === 0) continue;
        for (const [musculo, peso] of pesosDeEjercicio(ej.musculo, ej.secundarios)) {
          const valores = mapa.get(musculo) ?? puntos.map(() => 0);
          valores[i] += n * peso;
          mapa.set(musculo, valores);
        }
      }
    }
  }
  const musculos: SerieMusculo[] = [...mapa].map(([musculo, valores]) => ({
    musculo,
    valores: valores.map(redondear),
    total: redondear(valores.reduce((a, b) => a + b, 0)),
  }));
  musculos.sort((a, b) => b.total - a.total || a.musculo.localeCompare(b.musculo));
  return { puntos, musculos };
}

// ---------------------------------------------------------------------------------------------
// Diferencias entre dos periodos (para las tarjetas del gráfico de distribución)
// ---------------------------------------------------------------------------------------------

// 198k kg, 5.400 kg: cortado para que quepa en una tarjeta.
export function volumenCorto(kg: number) {
  return Math.abs(kg) >= 10000 ? `${Math.round(kg / 1000).toLocaleString('es-ES')}k kg` : `${numeroTexto(Math.round(kg))} kg`;
}

export type Diferencia = { valor: number; sube: boolean | null; texto: string }; // sube: null = sin cambio

// Cuánto ha cambiado una cifra respecto al periodo anterior, en absoluto (no en porcentaje).
// El texto va sin signo: la flecha de la tarjeta ya dice si sube o baja.
export function diferencia(actual: Totales, anterior: Totales, metrica: Metrica): Diferencia {
  const valor = valorMetrica(actual, metrica) - valorMetrica(anterior, metrica);
  const absoluto = Math.abs(valor);
  const texto =
    metrica === 'volumen' ? volumenCorto(absoluto) : metrica === 'tiempo' ? duracionTexto(absoluto) : numeroTexto(absoluto);
  // Un cambio que se redondea a nada (menos de un minuto, menos de 1 kg) cuenta como "sin cambio".
  const nulo = metrica === 'tiempo' ? absoluto < 30 : metrica === 'volumen' ? absoluto < 0.5 : absoluto < 0.05;
  return { valor, sube: nulo ? null : valor > 0, texto };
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
          texto: 'Tonelaje',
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

// Ejercicios de peso corporal (dominadas, fondos...): lo que mejora son las repeticiones.
// Las gráficas de peso solo salen si alguna vez se ha hecho con lastre.
export function metricasCorporal(sesiones: SesionEjercicio[]): MetricaProgreso[] {
  const conLastre = sesiones.some((s) => validas(s.series).some((x) => (x.peso_kg ?? 0) > 0));
  const [maximas, total] = metricasProgreso('reps');
  if (!conLastre) return [maximas, total];
  // Con tres opciones hacen falta nombres cortos para que quepan.
  return [
    { ...maximas, texto: 'Máx. reps' },
    { ...total, texto: 'Reps totales' },
    { ...metricasProgreso('peso_reps')[0], clave: 'lastre', texto: 'Lastre máx.' },
  ];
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
