// Progresión de un ejercicio: avisa de estancamientos y recomienda cuándo subir el peso.
// Este archivo es lógica pura (sin base de datos ni pantallas).
//
// Qué cuenta: solo las series completadas que no son de calentamiento y tienen peso y repeticiones.
// Para comparar sesiones se usa la fuerza estimada (fórmula de Epley, la misma idea que el 1RM de los récords):
// así subir el peso o hacer más repeticiones con el mismo peso cuentan como mejora.
import type { SesionEjercicio } from './estadisticas';
import { cuentaSerie } from './estadisticas';

export type SerieProgresion = { peso_kg: number | null; reps: number | null; tipo_serie: string; completada?: boolean };

const DIA = 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------------------------
// Reglas (se pueden tocar aquí sin cambiar nada más)
// ---------------------------------------------------------------------------------------------

export const REGLAS = {
  // Estancado = estas sesiones seguidas sin superar tu mejor marca...
  sesionesSinMejora: 4,
  // ...repartidas en al menos estos días (si no, es que has entrenado mucho seguido, no que te hayas parado).
  diasMinimos: 14,
  // Si llevas más días sin hacer el ejercicio, ya no se avisa: no tiene sentido hablar de estancamiento.
  diasMaximosSinHacerlo: 45,
  // Una pausa así de larga separa dos etapas: lo de antes de la pausa no cuenta como tu mejor marca de ahora.
  pausaLarga: 42,
  // Para recomendar subir peso hacen falta al menos estas series con el peso más alto de la sesión...
  seriesParaSubir: 2,
  // ...y que la sesión no sea más antigua que esto.
  diasMaximosParaSubir: 60,
};

// A partir de cuántas repeticiones en todas las series se recomienda subir (doble progresión).
export const OPCIONES_REPS_TECHO = [6, 8, 10, 12, 15];
export const REPS_TECHO_POR_DEFECTO = 12;

export type AjustesProgresion = { avisos: boolean; repsTecho: number };

export const AJUSTES_POR_DEFECTO: AjustesProgresion = { avisos: true, repsTecho: REPS_TECHO_POR_DEFECTO };

// Lo que haya guardado puede venir roto o de una versión anterior: se queda con lo válido.
export function normalizarAjustes(crudo: unknown): AjustesProgresion {
  const r = (crudo && typeof crudo === 'object' ? crudo : {}) as Record<string, unknown>;
  return {
    avisos: typeof r.avisos === 'boolean' ? r.avisos : AJUSTES_POR_DEFECTO.avisos,
    repsTecho: typeof r.repsTecho === 'number' && OPCIONES_REPS_TECHO.includes(r.repsTecho) ? r.repsTecho : AJUSTES_POR_DEFECTO.repsTecho,
  };
}

// ---------------------------------------------------------------------------------------------
// Una sesión resumida
// ---------------------------------------------------------------------------------------------

const redondear = (n: number) => Math.round(n * 100) / 100;

// Peso × (1 + reps / 30). Con 1 repetición es el propio peso.
export function fuerzaEstimada(peso: number, reps: number) {
  return redondear(reps === 1 ? peso : peso * (1 + reps / 30));
}

export type SerieTrabajo = { peso: number; reps: number };

export type SesionResumida = {
  inicio: string;
  tiempo: number; // ms
  series: SerieTrabajo[]; // solo las series de trabajo
  pesoMax: number;
  mejor: SerieTrabajo; // la serie con más fuerza estimada
  fuerza: number;
};

export function resumirSesion(sesion: { inicio: string; series: SerieProgresion[] }): SesionResumida | null {
  const series: SerieTrabajo[] = [];
  for (const s of sesion.series) {
    const peso = Number(s.peso_kg ?? 0); // por si algún número llega como texto
    const reps = Number(s.reps ?? 0);
    // En una sesión ya guardada todas las series están completadas; "completada" solo se mira si viene.
    const hecha = s.completada === undefined ? s.tipo_serie !== 'calentamiento' : cuentaSerie({ ...s, completada: s.completada });
    if (hecha && peso > 0 && reps > 0) series.push({ peso, reps });
  }
  const tiempo = Date.parse(sesion.inicio);
  if (series.length === 0 || Number.isNaN(tiempo)) return null;

  let mejor = series[0];
  for (const s of series) if (fuerzaEstimada(s.peso, s.reps) > fuerzaEstimada(mejor.peso, mejor.reps)) mejor = s;
  return {
    inicio: sesion.inicio,
    tiempo,
    series,
    pesoMax: Math.max(...series.map((s) => s.peso)),
    mejor,
    fuerza: fuerzaEstimada(mejor.peso, mejor.reps),
  };
}

// Si un ejercicio sale dos veces en el mismo entreno, cuenta como una sola sesión.
export function agruparPorEntreno(sesiones: SesionEjercicio[]): SesionEjercicio[] {
  const mapa = new Map<string, SesionEjercicio>();
  for (const s of sesiones) {
    const previa = mapa.get(s.inicio);
    mapa.set(s.inicio, previa ? { inicio: s.inicio, series: [...previa.series, ...s.series] } : s);
  }
  return [...mapa.values()];
}

// Las sesiones válidas, de la más antigua a la más reciente.
export function sesionesResumidas(sesiones: SesionEjercicio[]): SesionResumida[] {
  return agruparPorEntreno(sesiones)
    .map(resumirSesion)
    .filter((s): s is SesionResumida => s !== null)
    .sort((a, b) => a.tiempo - b.tiempo);
}

// ---------------------------------------------------------------------------------------------
// Estancamiento
// ---------------------------------------------------------------------------------------------

export type Estancamiento = {
  sesiones: number; // sesiones seguidas sin superar la mejor marca
  dias: number; // días desde la sesión de la mejor marca hasta la última
  mejor: SerieTrabajo; // la mejor marca
  desde: string; // fecha ISO de la sesión de la mejor marca
};

export function detectarEstancamiento(sesiones: SesionEjercicio[], hoy: Date): Estancamiento | null {
  const todas = sesionesResumidas(sesiones);

  // Solo cuenta la etapa actual: desde la última pausa larga.
  let inicioEtapa = 0;
  for (let i = 1; i < todas.length; i++) {
    if (todas[i].tiempo - todas[i - 1].tiempo > REGLAS.pausaLarga * DIA) inicioEtapa = i;
  }
  const etapa = todas.slice(inicioEtapa);
  if (etapa.length < REGLAS.sesionesSinMejora + 1) return null;

  const ultima = etapa[etapa.length - 1];
  if (hoy.getTime() - ultima.tiempo > REGLAS.diasMaximosSinHacerlo * DIA) return null;

  // La sesión que fijó la mejor marca (si hay empate, la primera: igualar no es mejorar).
  let iMejor = 0;
  for (let i = 1; i < etapa.length; i++) if (etapa[i].fuerza > etapa[iMejor].fuerza) iMejor = i;

  const sinMejora = etapa.length - 1 - iMejor;
  const dias = Math.round((ultima.tiempo - etapa[iMejor].tiempo) / DIA);
  if (sinMejora < REGLAS.sesionesSinMejora || dias < REGLAS.diasMinimos) return null;

  return { sesiones: sinMejora, dias, mejor: etapa[iMejor].mejor, desde: etapa[iMejor].inicio };
}

// ---------------------------------------------------------------------------------------------
// Subir peso
// ---------------------------------------------------------------------------------------------

// Cuánto se sube cada vez. null = con ese equipamiento no tiene sentido recomendar peso.
export function incrementoPara(equipamiento: string | null, peso: number): number | null {
  if (equipamiento === null || equipamiento.trim() === '') return peso >= 100 ? 5 : 2.5; // ejercicio propio sin equipamiento
  const e = equipamiento.trim().toLowerCase();
  if (e === 'mancuerna') return peso < 10 ? 1 : 2;
  if (e === 'pesa rusa') return 2;
  if (e === 'con lastre') return 2.5;
  if (e.startsWith('barra') || e === 'polea' || e.startsWith('máquina') || e.startsWith('maquina')) return peso >= 100 ? 5 : 2.5;
  return null; // peso corporal, asistido, bandas, balones, cardio...
}

// Los ejercicios asistidos funcionan al revés (más peso = más ayuda), así que no se miden con estas reglas.
export const sePuedeMedir = (equipamiento: string | null) => (equipamiento ?? '').trim().toLowerCase() !== 'asistido';

export type Subida = {
  pesoActual: number;
  pesoSugerido: number;
  paso: number;
  repsLogradas: number; // las repeticiones de la serie más floja con el peso más alto
  series: number; // cuántas series hizo con ese peso
};

// Mira la última sesión: si en todas las series con el peso más alto llegaste al techo de repeticiones, toca subir.
export function recomendarSubida(
  ultima: { inicio: string | null; series: SerieProgresion[] },
  equipamiento: string | null,
  repsTecho: number,
  hoy: Date
): Subida | null {
  const sesion = resumirSesion({ inicio: ultima.inicio ?? hoy.toISOString(), series: ultima.series });
  if (!sesion) return null;
  if (ultima.inicio && hoy.getTime() - sesion.tiempo > REGLAS.diasMaximosParaSubir * DIA) return null;

  const enElTope = sesion.series.filter((s) => s.peso === sesion.pesoMax);
  if (enElTope.length < REGLAS.seriesParaSubir) return null;
  const repsLogradas = Math.min(...enElTope.map((s) => s.reps));
  if (repsLogradas < repsTecho) return null;

  const paso = incrementoPara(equipamiento, sesion.pesoMax);
  if (paso === null) return null;
  return {
    pesoActual: sesion.pesoMax,
    pesoSugerido: redondear(sesion.pesoMax + paso),
    paso,
    repsLogradas,
    series: enElTope.length,
  };
}

// ---------------------------------------------------------------------------------------------
// Todo junto, para una pantalla
// ---------------------------------------------------------------------------------------------

export type AvisosEjercicio = { estancamiento: Estancamiento | null; subida: Subida | null };

// Dado todo el historial de un ejercicio, qué avisos tocan. La subida se calcula con la sesión más reciente.
export function avisosDeEjercicio(
  sesiones: SesionEjercicio[],
  equipamiento: string | null,
  ajustes: AjustesProgresion,
  hoy: Date
): AvisosEjercicio {
  if (!ajustes.avisos || !sePuedeMedir(equipamiento)) return { estancamiento: null, subida: null };
  const agrupadas = agruparPorEntreno(sesiones);
  const ordenadas = sesionesResumidas(agrupadas);
  const reciente = ordenadas[ordenadas.length - 1];
  const sesionReciente = reciente ? agrupadas.find((s) => s.inicio === reciente.inicio) : undefined;
  return {
    estancamiento: detectarEstancamiento(agrupadas, hoy),
    subida: sesionReciente ? recomendarSubida(sesionReciente, equipamiento, ajustes.repsTecho, hoy) : null,
  };
}

// ---------------------------------------------------------------------------------------------
// Textos
// ---------------------------------------------------------------------------------------------

const num = (n: number) => n.toLocaleString('es-ES', { maximumFractionDigits: 2 });
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function textoSerieTrabajo(s: SerieTrabajo) {
  return `${num(s.peso)} kg × ${s.reps}`;
}

export function textoEstancamiento(e: Estancamiento) {
  const semanas = Math.max(2, Math.round(e.dias / 7));
  return `Llevas ${e.sesiones} sesiones (unas ${semanas} semanas) sin superar tu mejor marca: ${textoSerieTrabajo(e.mejor)}.`;
}

export const CONSEJO_ESTANCAMIENTO =
  'Prueba a bajar el peso una semana, cambiar el rango de repeticiones o descansar más entre series.';

export function textoSubida(s: Subida) {
  return `Hiciste ${plural(s.series, 'serie', 'series')} con ${num(s.pesoActual)} kg y llegaste a ${s.repsLogradas} repeticiones o más. Prueba con ${num(s.pesoSugerido)} kg.`;
}
