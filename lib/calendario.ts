// Cálculos del calendario del selector de fecha. Lógica pura, sin pantallas.
import { aISO } from './cuerpo';

export type Mes = { anio: number; mes: number }; // mes: 0 = enero

export const mesDe = (f: Date): Mes => ({ anio: f.getFullYear(), mes: f.getMonth() });

export const sumarMeses = (m: Mes, n: number): Mes => {
  const f = new Date(m.anio, m.mes + n, 1);
  return { anio: f.getFullYear(), mes: f.getMonth() };
};

export const compararMeses = (a: Mes, b: Mes) => (a.anio - b.anio) * 12 + (a.mes - b.mes);

// "diciembre 2026"
export function nombreMes(m: Mes) {
  const texto = new Date(m.anio, m.mes, 1).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const LETRAS_DIAS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

// Las semanas del mes, empezando en lunes. Los huecos de antes del día 1 y después del último son null.
export function semanasDelMes(m: Mes): (string | null)[][] {
  const dias = new Date(m.anio, m.mes + 1, 0).getDate();
  const huecosAntes = (new Date(m.anio, m.mes, 1).getDay() + 6) % 7;
  const celdas: (string | null)[] = [
    ...Array<null>(huecosAntes).fill(null),
    ...Array.from({ length: dias }, (_, i) => aISO(new Date(m.anio, m.mes, i + 1))),
  ];
  while (celdas.length % 7 !== 0) celdas.push(null);
  const semanas: (string | null)[][] = [];
  for (let i = 0; i < celdas.length; i += 7) semanas.push(celdas.slice(i, i + 7));
  return semanas;
}
