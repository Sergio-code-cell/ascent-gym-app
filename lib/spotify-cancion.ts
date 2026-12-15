// Lo que enseña el widget de Spotify y cómo se saca de la respuesta de la API.
// Sin imports de React Native para poder probarlo suelto.

export type CancionSpotify = {
  titulo: string;
  artistas: string;
  imagen: string | null;
  reproduciendo: boolean;
};

type Imagen = { url?: string; width?: number | null };

// Elige la carátula más pequeña que aún se ve bien en 48 px (la API las devuelve de mayor a menor).
function elegirImagen(imagenes: Imagen[] | undefined): string | null {
  const validas = (imagenes ?? []).filter((i): i is Imagen & { url: string } => !!i?.url);
  if (validas.length === 0) return null;
  const suficientes = validas.filter((i) => (i.width ?? 0) >= 96);
  const lista = suficientes.length > 0 ? suficientes : validas;
  return lista.reduce((a, b) => ((a.width ?? 1e9) <= (b.width ?? 1e9) ? a : b)).url;
}

// Respuesta de GET /me/player/currently-playing (código 200). Devuelve null si no hay nada que enseñar.
export function cancionDesdeRespuesta(json: unknown): CancionSpotify | null {
  if (!json || typeof json !== 'object') return null;
  const r = json as {
    is_playing?: boolean;
    currently_playing_type?: string;
    item?: {
      name?: string;
      artists?: { name?: string }[];
      album?: { images?: Imagen[] };
      images?: Imagen[];
      show?: { name?: string; images?: Imagen[] };
    } | null;
  };
  const reproduciendo = r.is_playing === true;

  // Anuncios: la API no da el elemento, solo el tipo.
  if (!r.item) {
    return r.currently_playing_type === 'ad' ? { titulo: 'Anuncio', artistas: 'Spotify', imagen: null, reproduciendo } : null;
  }

  const titulo = r.item.name?.trim();
  if (!titulo) return null;

  // Canción: artistas y carátula del álbum. Podcast: nombre del programa y su imagen.
  const artistas = r.item.artists?.length
    ? r.item.artists.map((a) => a.name).filter(Boolean).join(', ')
    : (r.item.show?.name ?? '');
  const imagen = elegirImagen(r.item.album?.images ?? r.item.images ?? r.item.show?.images);

  return { titulo, artistas, imagen, reproduciendo };
}
