// Lógica pura de amigos y privacidad (sin pantallas ni base de datos).

export type Categoria = 'entrenos' | 'records' | 'estadisticas' | 'cuerpo' | 'rutinas';
export type Visibilidad = 'amigos' | 'privado';
export type Privacidad = Record<Categoria, Visibilidad>;

export const CATEGORIAS: { clave: Categoria; titulo: string; descripcion: string }[] = [
  { clave: 'entrenos', titulo: 'Entrenos', descripcion: 'Tus entrenos terminados, con ejercicios, series y notas. También salen en Inicio de tus amigos.' },
  { clave: 'estadisticas', titulo: 'Estadísticas', descripcion: 'Tonelaje, series, tiempo y reparto por músculo.' },
  { clave: 'records', titulo: 'Récords', descripcion: 'Tus mejores marcas de cada ejercicio.' },
  { clave: 'rutinas', titulo: 'Rutinas', descripcion: 'Tus rutinas y carpetas.' },
  { clave: 'cuerpo', titulo: 'Peso y medidas', descripcion: 'Tu peso corporal y tus medidas.' },
];

// Lo que ven tus amigos si no cambias nada: todo menos el cuerpo. (Igual que en la base de datos.)
export const PRIVACIDAD_POR_DEFECTO: Privacidad = {
  entrenos: 'amigos',
  records: 'amigos',
  estadisticas: 'amigos',
  cuerpo: 'privado',
  rutinas: 'amigos',
};

// Convierte lo que llega de la base de datos en unos ajustes completos y válidos.
export function normalizarPrivacidad(fila: unknown): Privacidad {
  const origen = (fila && typeof fila === 'object' ? fila : {}) as Record<string, unknown>;
  const resultado = { ...PRIVACIDAD_POR_DEFECTO };
  for (const { clave } of CATEGORIAS) {
    const v = origen[clave];
    if (v === 'amigos' || v === 'privado') resultado[clave] = v;
  }
  return resultado;
}

export type PerfilBasico = { id: string; username: string; display_name: string | null; avatar_url: string | null };

export const nombreDe = (p: { display_name: string | null; username: string }) => p.display_name?.trim() || p.username;

// Cómo estáis tú y otra persona.
export type Amistad = 'ninguna' | 'enviada' | 'recibida' | 'amigos';

export type Permisos = Record<Categoria, boolean>;

export type PerfilAmigo = PerfilBasico & {
  amistad: Amistad;
  permisos: Permisos;
  total_entrenos: number | null; // null si no puedes ver sus entrenos
};

// El texto que se escribe al buscar → lo que se busca en la base de datos.
// Los nombres de usuario solo tienen letras minúsculas, números, "_" y ".", y de 3 a 20 caracteres.
export function limpiarBusqueda(texto: string): string {
  return texto.toLowerCase().replace(/^@+/, '').replace(/[^a-z0-9_.]/g, '').slice(0, 20);
}

export const MIN_BUSQUEDA = 2;

export type FilaAmistad = {
  id: string;
  solicitante_id: string;
  destinatario_id: string;
  estado: 'pendiente' | 'aceptada';
};

// Cómo estás con cada persona, a partir de tus filas de amistad.
export function amistadCon(yo: string, otro: string, filas: FilaAmistad[]): { amistad: Amistad; fila: FilaAmistad | null } {
  const fila = filas.find(
    (f) => (f.solicitante_id === yo && f.destinatario_id === otro) || (f.destinatario_id === yo && f.solicitante_id === otro)
  );
  if (!fila) return { amistad: 'ninguna', fila: null };
  if (fila.estado === 'aceptada') return { amistad: 'amigos', fila };
  return { amistad: fila.solicitante_id === yo ? 'enviada' : 'recibida', fila };
}

// Fecha corta y relativa para el feed: "hoy", "ayer", "hace 3 días", o el día.
export function haceCuanto(iso: string, ahora: Date = new Date()): string {
  const fecha = new Date(iso);
  const inicioDia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const dias = Math.round((inicioDia(ahora) - inicioDia(fecha)) / 86400000);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  if (dias < 7) return `Hace ${dias} días`;
  return fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: fecha.getFullYear() === ahora.getFullYear() ? undefined : 'numeric' });
}
