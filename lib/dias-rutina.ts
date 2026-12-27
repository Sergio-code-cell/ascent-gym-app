// Los días de la semana de una rutina (ninguno, uno o varios). Lógica pura, sin pantallas ni base de datos.
// Se guardan como una lista de números de menor a mayor: 1 = lunes, 2 = martes ... 7 = domingo.

export const DIAS_SEMANA = [
  { valor: 1, nombre: 'Lunes', corto: 'Lun' },
  { valor: 2, nombre: 'Martes', corto: 'Mar' },
  { valor: 3, nombre: 'Miércoles', corto: 'Mié' },
  { valor: 4, nombre: 'Jueves', corto: 'Jue' },
  { valor: 5, nombre: 'Viernes', corto: 'Vie' },
  { valor: 6, nombre: 'Sábado', corto: 'Sáb' },
  { valor: 7, nombre: 'Domingo', corto: 'Dom' },
] as const;

// Lo que se lee en la tarjeta: "Lunes" con un día, "Lun, Mié, Vie" con varios, "Todos los días" con los siete.
// null si la rutina no tiene días.
export function textoDias(dias: number[] | null | undefined): string | null {
  const suyos = DIAS_SEMANA.filter((d) => dias?.includes(d.valor));
  if (suyos.length === 0) return null;
  if (suyos.length === 1) return suyos[0].nombre;
  if (suyos.length === DIAS_SEMANA.length) return 'Todos los días';
  return suyos.map((d) => d.corto).join(', ');
}

// Pone el día si no estaba y lo quita si estaba. Siempre de lunes a domingo, sea cual sea el orden en que se tocan.
export const alternarDia = (dias: number[], dia: number) =>
  dias.includes(dia) ? dias.filter((d) => d !== dia) : [...dias, dia].sort((a, b) => a - b);

// El día de la semana de una fecha, en la hora del móvil: lunes = 1 ... domingo = 7.
export const diaDeLaSemana = (fecha: Date) => (fecha.getDay() === 0 ? 7 : fecha.getDay());

// Las rutinas de una carpeta tal como salen en Inicio: primero las de hoy y luego el resto,
// cada grupo en el orden que ya tenían. No cambia la lista original.
export function ordenarParaInicio<T extends { dias_semana: number[] }>(rutinas: T[], hoy: number): T[] {
  return [...rutinas.filter((r) => r.dias_semana.includes(hoy)), ...rutinas.filter((r) => !r.dias_semana.includes(hoy))];
}
