// En qué orden se enseñan los músculos y el equipamiento al elegirlos: lo que va junto, cerca, y lo raro al final.
// Van de tres en tres porque en el móvil salen tres por fila.

export const ORDEN_MUSCULOS = [
  'pectorales', 'dorsales', 'espalda alta',
  'deltoides', 'trapecio', 'columna',
  'bíceps', 'tríceps', 'antebrazos',
  'abdominales', 'oblicuos', 'serrato anterior', 'elevador de la escápula',
  'cuádriceps', 'isquiotibiales', 'glúteos',
  'gemelos', 'aductores', 'abductores',
  'sistema cardiovascular',
];

export const ORDEN_EQUIPOS = [
  'mancuerna', 'barra', 'barra Z',
  'polea', 'máquina de palanca', 'máquina Smith',
  'peso corporal', 'con lastre', 'máquina de trineo',
  'banda elástica', 'banda de resistencia', 'pesa rusa',
  'barra olímpica', 'barra hexagonal', 'rueda abdominal',
  'pelota de estabilidad', 'cuerda', 'escaladora',
  'elíptica',
];

// Los valores distintos que hay en el catálogo, en ese orden. Los que no están en él van al final, por orden alfabético.
export function opcionesEnOrden(valores: (string | null)[], orden: string[]): string[] {
  const puesto = (v: string) => (orden.includes(v) ? orden.indexOf(v) : orden.length);
  return [...new Set(valores.filter((v): v is string => !!v))].sort((a, b) => puesto(a) - puesto(b) || a.localeCompare(b, 'es'));
}
