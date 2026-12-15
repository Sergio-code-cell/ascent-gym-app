// El día de la semana de una rutina. Lógica pura, sin pantallas ni base de datos.
// Se guarda como número: 1 = lunes, 2 = martes ... 7 = domingo.

export const DIAS_SEMANA = [
  { valor: 1, nombre: 'Lunes', corto: 'Lun' },
  { valor: 2, nombre: 'Martes', corto: 'Mar' },
  { valor: 3, nombre: 'Miércoles', corto: 'Mié' },
  { valor: 4, nombre: 'Jueves', corto: 'Jue' },
  { valor: 5, nombre: 'Viernes', corto: 'Vie' },
  { valor: 6, nombre: 'Sábado', corto: 'Sáb' },
  { valor: 7, nombre: 'Domingo', corto: 'Dom' },
] as const;

// "Lunes"... o null si la rutina no tiene día (o el número no vale).
export const nombreDia = (dia: number | null | undefined) => DIAS_SEMANA.find((d) => d.valor === dia)?.nombre ?? null;

// El día de la semana de una fecha, en la hora del móvil: lunes = 1 ... domingo = 7.
export const diaDeLaSemana = (fecha: Date) => (fecha.getDay() === 0 ? 7 : fecha.getDay());

// Las rutinas de una carpeta tal como salen en Inicio: primero las de hoy y luego el resto,
// cada grupo en el orden que ya tenían. No cambia la lista original.
export function ordenarParaInicio<T extends { dia_semana: number | null }>(rutinas: T[], hoy: number): T[] {
  return [...rutinas.filter((r) => r.dia_semana === hoy), ...rutinas.filter((r) => r.dia_semana !== hoy)];
}
