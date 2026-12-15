// Convierte los errores técnicos (de Supabase, de la red...) en un mensaje que se entienda.
// Sin imports de React Native para poder probarlo suelto.

function textoDe(e: unknown): { mensaje: string; codigo: string } {
  if (typeof e === 'string') return { mensaje: e, codigo: '' };
  if (e && typeof e === 'object') {
    const r = e as { message?: unknown; code?: unknown; details?: unknown };
    const mensaje = typeof r.message === 'string' ? r.message : typeof r.details === 'string' ? r.details : '';
    return { mensaje, codigo: typeof r.code === 'string' ? r.code : '' };
  }
  return { mensaje: '', codigo: '' };
}

export function esErrorDeRed(e: unknown) {
  const { mensaje } = textoDe(e);
  return /network request failed|failed to fetch|networkerror|load failed|timed? ?out|fetch failed|offline|ERR_INTERNET/i.test(mensaje);
}

export function mensajeError(e: unknown): string {
  const { mensaje, codigo } = textoDe(e);

  if (esErrorDeRed(e)) return 'No hay conexión con el servidor. Comprueba tu internet e inténtalo de nuevo.';
  if (/jwt expired|invalid jwt|refresh token|not authenticated|session.*(expired|missing)/i.test(mensaje)) {
    return 'Tu sesión ha caducado. Cierra sesión en el Perfil y vuelve a entrar.';
  }
  if (codigo === '42501' || /row-level security|permission denied/i.test(mensaje)) {
    return 'No tienes permiso para hacer eso.';
  }
  if (codigo === '23505' || /duplicate key/i.test(mensaje)) return 'Ya existe algo igual.';
  if (codigo === '23503') return 'Falta un dato relacionado: puede que se haya borrado desde otro sitio.';
  if (/payload too large|too large|413/i.test(mensaje)) return 'El archivo es demasiado grande.';

  return mensaje ? mensaje : 'Algo ha salido mal. Inténtalo de nuevo.';
}
