// Peso corporal y medidas. Este archivo es lógica pura (sin base de datos ni pantallas).
//
// Hay un registro por día (la base de datos no deja repetir fecha). Cada registro puede tener
// solo algunos datos: un día solo el peso, otro solo la cintura... Peso en kg y medidas en cm.
import { rangoReciente, type OpcionRango, type PuntoProgreso, type Rango } from './estadisticas';

export type ClaveCampo =
  | 'peso_kg'
  | 'grasa_pct'
  | 'cuello'
  | 'hombros'
  | 'pecho'
  | 'cintura'
  | 'cadera'
  | 'brazo_izq'
  | 'brazo_der'
  | 'antebrazo_izq'
  | 'antebrazo_der'
  | 'muslo_izq'
  | 'muslo_der'
  | 'gemelo_izq'
  | 'gemelo_der';

export type CampoCuerpo = {
  clave: ClaveCampo;
  etiqueta: string;
  unidad: 'kg' | '%' | 'cm';
  decimales: number; // con cuántos decimales se guarda
  min: number;
  max: number;
  grupo: 'General' | 'Tronco' | 'Brazos' | 'Piernas';
};

const cm = (clave: ClaveCampo, etiqueta: string, grupo: CampoCuerpo['grupo']): CampoCuerpo => ({
  clave, etiqueta, unidad: 'cm', decimales: 1, min: 5, max: 300, grupo,
});

// En este orden salen en el formulario y en los desplegables.
export const CAMPOS: CampoCuerpo[] = [
  { clave: 'peso_kg', etiqueta: 'Peso', unidad: 'kg', decimales: 2, min: 20, max: 400, grupo: 'General' },
  { clave: 'grasa_pct', etiqueta: 'Grasa corporal', unidad: '%', decimales: 1, min: 1, max: 80, grupo: 'General' },
  cm('cuello', 'Cuello', 'Tronco'),
  cm('hombros', 'Hombros', 'Tronco'),
  cm('pecho', 'Pecho', 'Tronco'),
  cm('cintura', 'Cintura', 'Tronco'),
  cm('cadera', 'Cadera', 'Tronco'),
  cm('brazo_izq', 'Brazo izquierdo', 'Brazos'),
  cm('brazo_der', 'Brazo derecho', 'Brazos'),
  cm('antebrazo_izq', 'Antebrazo izquierdo', 'Brazos'),
  cm('antebrazo_der', 'Antebrazo derecho', 'Brazos'),
  cm('muslo_izq', 'Muslo izquierdo', 'Piernas'),
  cm('muslo_der', 'Muslo derecho', 'Piernas'),
  cm('gemelo_izq', 'Gemelo izquierdo', 'Piernas'),
  cm('gemelo_der', 'Gemelo derecho', 'Piernas'),
];

export const GRUPOS_CAMPOS: CampoCuerpo['grupo'][] = ['General', 'Tronco', 'Brazos', 'Piernas'];

export const campoDe = (clave: ClaveCampo) => CAMPOS.find((c) => c.clave === clave)!;

export type Valores = Record<ClaveCampo, number | null>;
export type Registro = Valores & { id: string; fecha: string; notas: string | null }; // fecha: "2026-12-15"
export type DatosRegistro = Valores & { fecha: string; notas: string | null };

// ---------------------------------------------------------------------------------------------
// Fechas. Se guardan como "AAAA-MM-DD" y se leen con el calendario del móvil: nunca con new Date("2026-12-15"),
// que lo interpreta en hora UTC y puede dar el día anterior.
// ---------------------------------------------------------------------------------------------

const dos = (n: number) => String(n).padStart(2, '0');

export const aISO = (f: Date) => `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}`;

export function deISO(texto: string): Date {
  const [a, m, d] = texto.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export const fechaValida = (texto: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  return aISO(deISO(texto)) === texto; // rechaza el 31 de febrero
};

const sinPunto = (t: string) => t.replace(/\./g, '');

// "mar, 15 dic 2026"
export const fechaLarga = (texto: string) =>
  sinPunto(deISO(texto).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }));

// "15 dic"
export const fechaCorta = (texto: string) => sinPunto(deISO(texto).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));

// "Hoy", "Ayer" o la fecha completa.
export function fechaRelativa(texto: string, hoy: string) {
  if (texto === hoy) return 'Hoy';
  const ayer = deISO(hoy);
  ayer.setDate(ayer.getDate() - 1);
  return texto === aISO(ayer) ? 'Ayer' : fechaLarga(texto);
}

// ---------------------------------------------------------------------------------------------
// Números escritos a mano
// ---------------------------------------------------------------------------------------------

// El número como lo escribiría una persona: 72.5 → "72,5".
export const numeroATexto = (n: number) => String(n).replace('.', ',');

export function valorTexto(valor: number, campo: CampoCuerpo) {
  return `${valor.toLocaleString('es-ES', { maximumFractionDigits: campo.decimales })} ${campo.unidad}`;
}

// El cambio con su signo: "+0,8 kg", "−1,2 kg", "Sin cambios".
export function cambioTexto(cambio: number, campo: CampoCuerpo) {
  const abs = Math.abs(cambio);
  const redondeado = Math.round(abs * 10 ** campo.decimales) / 10 ** campo.decimales;
  if (redondeado === 0) return 'Sin cambios';
  return `${cambio > 0 ? '+' : '−'}${valorTexto(redondeado, campo)}`;
}

export type Lectura = { valor: number | null } | { error: string };

// Lee lo que se ha escrito en un campo. Vacío = sin dato. Acepta coma o punto como separador de decimales.
export function leerNumero(texto: string, campo: CampoCuerpo): Lectura {
  const limpio = texto.trim().replace(',', '.');
  if (limpio === '') return { valor: null };
  if (!/^\d+(\.\d+)?$/.test(limpio)) return { error: `${campo.etiqueta}: escribe un número, por ejemplo 72,5.` };
  const n = Number(limpio);
  if (!(n >= campo.min && n <= campo.max)) {
    return { error: `${campo.etiqueta}: tiene que estar entre ${campo.min} y ${campo.max} ${campo.unidad}.` };
  }
  const factor = 10 ** campo.decimales;
  return { valor: Math.round(n * factor) / factor };
}

// ---------------------------------------------------------------------------------------------
// El formulario
// ---------------------------------------------------------------------------------------------

export type Borrador = { fecha: string; textos: Record<ClaveCampo, string>; notas: string };

export function borradorVacio(fecha: string): Borrador {
  const textos = Object.fromEntries(CAMPOS.map((c) => [c.clave, ''])) as Record<ClaveCampo, string>;
  return { fecha, textos, notas: '' };
}

export function registroABorrador(r: Registro): Borrador {
  const b = borradorVacio(r.fecha);
  for (const c of CAMPOS) b.textos[c.clave] = r[c.clave] == null ? '' : numeroATexto(r[c.clave]!);
  b.notas = r.notas ?? '';
  return b;
}

export type Validacion = { ok: true; datos: DatosRegistro } | { ok: false; error: string };

export function validarBorrador(b: Borrador, hoy: string): Validacion {
  if (!fechaValida(b.fecha)) return { ok: false, error: 'La fecha no es válida.' };
  if (b.fecha > hoy) return { ok: false, error: 'No se puede registrar un día que aún no ha llegado.' };
  const valores = {} as Valores;
  for (const c of CAMPOS) {
    const lectura = leerNumero(b.textos[c.clave], c);
    if ('error' in lectura) return { ok: false, error: lectura.error };
    valores[c.clave] = lectura.valor;
  }
  if (CAMPOS.every((c) => valores[c.clave] === null)) return { ok: false, error: 'Rellena al menos un dato: peso, grasa o alguna medida.' };
  return { ok: true, datos: { ...valores, fecha: b.fecha, notas: b.notas.trim() || null } };
}

// ---------------------------------------------------------------------------------------------
// Gráficas y resúmenes
// ---------------------------------------------------------------------------------------------

// Los puntos de una medida, del más antiguo al más reciente. Los días sin ese dato no salen.
export function puntosMetrica(registros: Registro[], clave: ClaveCampo): PuntoProgreso[] {
  return registros
    .filter((r) => r[clave] != null)
    .sort((a, b) => (a.fecha < b.fecha ? -1 : 1))
    .map((r) => ({ x: deISO(r.fecha).getTime(), y: r[clave]!, inicio: deISO(r.fecha).toISOString() }));
}

export const RANGOS_CUERPO: { valor: OpcionRango; texto: string }[] = [
  { valor: '30d', texto: 'Últimos 30 días' },
  { valor: '3m', texto: 'Últimos 3 meses' },
  { valor: '6m', texto: 'Últimos 6 meses' },
  { valor: '1a', texto: 'Último año' },
  { valor: 'todo', texto: 'Todo' },
];

export function puntosEnRango(puntos: PuntoProgreso[], rango: Rango) {
  return puntos.filter((p) => p.x >= rango.desde.getTime() && p.x < rango.hasta.getTime());
}

// El rango de la gráfica. En "Todo" empieza el día del primer dato de esa medida.
export function rangoCuerpo(opcion: OpcionRango, hoy: Date, puntos: PuntoProgreso[]): Rango {
  return rangoReciente(opcion, hoy, puntos.length > 0 ? new Date(puntos[0].x) : undefined);
}

export type ResumenMetrica = { actual: number; primero: number; cambio: number; minimo: number; maximo: number };

export function resumenMetrica(puntos: PuntoProgreso[]): ResumenMetrica | null {
  if (puntos.length === 0) return null;
  const ys = puntos.map((p) => p.y);
  const actual = ys[ys.length - 1];
  const primero = ys[0];
  return { actual, primero, cambio: actual - primero, minimo: Math.min(...ys), maximo: Math.max(...ys) };
}

export type UltimoValor = { valor: number; fecha: string };

// El dato más reciente de cada medida, aunque sea de otro día distinto en cada una.
export function ultimosValores(registros: Registro[]): Partial<Record<ClaveCampo, UltimoValor>> {
  const orden = [...registros].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
  const resultado: Partial<Record<ClaveCampo, UltimoValor>> = {};
  for (const c of CAMPOS) {
    const r = orden.find((x) => x[c.clave] != null);
    if (r) resultado[c.clave] = { valor: r[c.clave]!, fecha: r.fecha };
  }
  return resultado;
}

// Cuántas medidas (grasa y centímetros) tiene un registro, sin contar el peso.
export const contarMedidas = (r: Registro) => CAMPOS.filter((c) => c.clave !== 'peso_kg' && r[c.clave] != null).length;
