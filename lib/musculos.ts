// Músculos y grupos musculares. Lógica pura, sin pantallas ni base de datos.
//
// El catálogo usa un nombre para el músculo principal ("pectorales") y otros distintos para los
// secundarios ("pecho", "pecho superior"). Aquí se unifican, y cada músculo se asigna a uno de los
// seis grupos del gráfico de distribución. Un músculo secundario cuenta la mitad que el principal.

export type Grupo = 'Espalda' | 'Pecho' | 'Core' | 'Hombros' | 'Brazos' | 'Piernas';

// En este orden se dibujan en el gráfico de radar.
export const GRUPOS: Grupo[] = ['Espalda', 'Pecho', 'Core', 'Hombros', 'Brazos', 'Piernas'];

export const PESO_SECUNDARIO = 0.5;

// nombre en el catálogo → [músculo unificado, grupo]. El grupo null no sale en el radar (cardio, cuello).
const TABLA: Record<string, [string, Grupo | null]> = {
  // Pecho
  pectorales: ['pectorales', 'Pecho'],
  pecho: ['pectorales', 'Pecho'],
  'pecho superior': ['pectorales', 'Pecho'],
  'serrato anterior': ['serrato anterior', 'Pecho'],
  // Espalda
  dorsales: ['dorsales', 'Espalda'],
  'dorsal ancho': ['dorsales', 'Espalda'],
  'espalda alta': ['espalda alta', 'Espalda'],
  espalda: ['espalda alta', 'Espalda'],
  romboides: ['espalda alta', 'Espalda'],
  'elevador de la escápula': ['espalda alta', 'Espalda'],
  trapecio: ['trapecio', 'Espalda'],
  columna: ['zona lumbar', 'Espalda'],
  'zona lumbar': ['zona lumbar', 'Espalda'],
  // Hombros
  deltoides: ['deltoides', 'Hombros'],
  hombros: ['deltoides', 'Hombros'],
  'deltoides posteriores': ['deltoides', 'Hombros'],
  'manguito rotador': ['deltoides', 'Hombros'],
  // Brazos
  bíceps: ['bíceps', 'Brazos'],
  braquial: ['bíceps', 'Brazos'],
  tríceps: ['tríceps', 'Brazos'],
  antebrazos: ['antebrazos', 'Brazos'],
  muñecas: ['antebrazos', 'Brazos'],
  'extensores de la muñeca': ['antebrazos', 'Brazos'],
  'flexores de la muñeca': ['antebrazos', 'Brazos'],
  manos: ['antebrazos', 'Brazos'],
  'músculos del agarre': ['antebrazos', 'Brazos'],
  // Core
  abdominales: ['abdominales', 'Core'],
  core: ['abdominales', 'Core'],
  'abdominales inferiores': ['abdominales', 'Core'],
  oblicuos: ['oblicuos', 'Core'],
  // Piernas
  cuádriceps: ['cuádriceps', 'Piernas'],
  isquiotibiales: ['isquiotibiales', 'Piernas'],
  glúteos: ['glúteos', 'Piernas'],
  gemelos: ['gemelos', 'Piernas'],
  sóleo: ['gemelos', 'Piernas'],
  tibiales: ['gemelos', 'Piernas'],
  tobillos: ['gemelos', 'Piernas'],
  pies: ['gemelos', 'Piernas'],
  'estabilizadores del tobillo': ['gemelos', 'Piernas'],
  aductores: ['aductores', 'Piernas'],
  'cara interna del muslo': ['aductores', 'Piernas'],
  ingle: ['aductores', 'Piernas'],
  abductores: ['abductores', 'Piernas'],
  'flexores de la cadera': ['flexores de la cadera', 'Piernas'],
  // Sin grupo
  'sistema cardiovascular': ['sistema cardiovascular', null],
  esternocleidomastoideo: ['cuello', null],
};

export function musculoUnificado(nombre: string): { musculo: string; grupo: Grupo | null } {
  const clave = nombre.trim().toLowerCase();
  const fila = TABLA[clave];
  return fila ? { musculo: fila[0], grupo: fila[1] } : { musculo: clave, grupo: null };
}

// Cuánto cuenta una serie del ejercicio para cada músculo: el principal 1, cada secundario la mitad.
// Si dos nombres se unifican en el mismo músculo, vale el mayor peso (no se suman).
export function pesosDeEjercicio(principal: string | null, secundarios: string[] = []): Map<string, number> {
  const pesos = new Map<string, number>();
  const poner = (nombre: string, peso: number) => {
    const { musculo } = musculoUnificado(nombre);
    pesos.set(musculo, Math.max(pesos.get(musculo) ?? 0, peso));
  };
  for (const s of secundarios) poner(s, PESO_SECUNDARIO);
  poner(principal ?? 'otros', 1);
  return pesos;
}

// Qué grupo le toca a un músculo ya unificado.
export function grupoDe(musculo: string): Grupo | null {
  return musculoUnificado(musculo).grupo;
}

// Colores de las líneas del gráfico de series por músculo.
export const PALETA = [
  '#4C8DFF', // azul
  '#F5B83D', // amarillo
  '#9B7BFF', // violeta
  '#F0903C', // naranja
  '#4FC3F7', // celeste
  '#FF6B5B', // coral
  '#3DDC97', // verde
  '#F58FB8', // rosa
  '#C5E04B', // lima
  '#B0B3BD', // gris
  '#2EC4B6', // turquesa
  '#D68A5C', // marrón claro
];
