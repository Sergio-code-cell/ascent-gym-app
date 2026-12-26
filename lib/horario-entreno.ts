// Cambiar cuándo se hizo un entreno ya guardado y cuánto duró. Lógica pura, sin pantallas.
import { aISO, deISO, fechaValida } from './cuerpo';

// Lo que se ve en el formulario, como texto mientras se escribe.
export type Horario = {
  fecha: string; // "2026-12-15"
  hora: string;
  minuto: string;
  durHoras: string;
  durMinutos: string;
};

export type Tramo = { inicio: string; fin: string }; // fechas ISO, como en la base de datos

const dos = (n: number) => String(n).padStart(2, '0');

export function horarioDe(inicioISO: string, finISO: string | null): Horario {
  const inicio = new Date(inicioISO);
  const minutos = finISO ? Math.max(0, Math.round((Date.parse(finISO) - inicio.getTime()) / 60000)) : 0;
  return {
    fecha: aISO(inicio),
    hora: dos(inicio.getHours()),
    minuto: dos(inicio.getMinutes()),
    durHoras: String(Math.floor(minutos / 60)),
    durMinutos: dos(minutos % 60),
  };
}

const entero = (texto: string, max: number) => {
  if (!/^\d{1,2}$/.test(texto.trim())) return null;
  const n = Number(texto);
  return n <= max ? n : null;
};

const igual = (a: Horario, b: Horario, campos: (keyof Horario)[]) => campos.every((c) => a[c] === b[c]);

// Convierte el formulario en las fechas que se guardan. Lo que no se ha tocado conserva sus segundos exactos.
export function leerHorario(h: Horario, original: Tramo, ahora: Date): Tramo | { error: string } {
  const antes = horarioDe(original.inicio, original.fin);
  const mismoInicio = igual(h, antes, ['fecha', 'hora', 'minuto']);
  const mismaDuracion = igual(h, antes, ['durHoras', 'durMinutos']);
  if (mismoInicio && mismaDuracion) return original;

  let inicio = Date.parse(original.inicio);
  if (!mismoInicio) {
    const hora = entero(h.hora, 23);
    const minuto = entero(h.minuto, 59);
    if (!fechaValida(h.fecha)) return { error: 'La fecha no es válida.' };
    if (hora === null || minuto === null) return { error: 'La hora de inicio no es válida. Escríbela de 00:00 a 23:59.' };
    const dia = deISO(h.fecha);
    inicio = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), hora, minuto).getTime();
  }

  let duracion = Date.parse(original.fin) - Date.parse(original.inicio);
  if (!mismaDuracion) {
    // Se pueden dejar las horas vacías: "" h 45 min.
    const horas = h.durHoras.trim() === '' ? 0 : entero(h.durHoras, 23);
    const minutos = h.durMinutos.trim() === '' ? 0 : entero(h.durMinutos, 59);
    if (horas === null || minutos === null) return { error: 'La duración no es válida. Los minutos van de 0 a 59.' };
    if (horas === 0 && minutos === 0) return { error: 'La duración tiene que ser de 1 minuto como mínimo.' };
    duracion = (horas * 60 + minutos) * 60000;
  }

  if (inicio + duracion > ahora.getTime()) return { error: 'El entreno no puede terminar en el futuro. Revisa la fecha, la hora y la duración.' };
  return { inicio: new Date(inicio).toISOString(), fin: new Date(inicio + duracion).toISOString() };
}
