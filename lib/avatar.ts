import { supabase } from './supabase';

const BUCKET = 'avatares';
export const MAX_BYTES_AVATAR = 5 * 1024 * 1024;

type Imagen = { uri: string; mimeType?: string | null; fileSize?: number | null };

function tipoDe(mime?: string | null) {
  if (mime === 'image/png' || mime === 'image/webp') return mime;
  return 'image/jpeg'; // HEIC y demás: el selector ya las convierte al recortar
}

// Sube la foto a tu carpeta del almacenamiento (una sola foto por usuario, se sustituye) y la guarda en el perfil.
export async function subirAvatar(userId: string, imagen: Imagen): Promise<string> {
  if (imagen.fileSize && imagen.fileSize > MAX_BYTES_AVATAR) throw new Error('La foto pesa más de 5 MB.');
  const datos = await (await fetch(imagen.uri)).arrayBuffer();
  if (datos.byteLength > MAX_BYTES_AVATAR) throw new Error('La foto pesa más de 5 MB.');

  const ruta = `${userId}/avatar`;
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(ruta, datos, { contentType: tipoDe(imagen.mimeType), upsert: true });
  if (error) throw error;

  // El número del final obliga a las apps a descargar la foto nueva en vez de la que tenían guardada.
  const url = `${supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl}?v=${Date.now()}`;
  const { error: errorPerfil } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', userId);
  if (errorPerfil) throw errorPerfil;
  return url;
}

export async function quitarAvatar(userId: string) {
  const { error: errorPerfil } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', userId);
  if (errorPerfil) throw errorPerfil;
  // Si el archivo ya no existía no pasa nada: lo importante es que el perfil quede sin foto.
  await supabase.storage.from(BUCKET).remove([`${userId}/avatar`]);
}
