import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { crearAlmacen } from './almacen';
import { cancionDesdeRespuesta, type CancionSpotify } from './spotify-cancion';

export type { CancionSpotify } from './spotify-cancion';

// En la versión web, cierra la ventana de inicio de sesión al volver de Spotify.
WebBrowser.maybeCompleteAuthSession();

// Es público (no es un secreto): el inicio de sesión usa PKCE y no necesita clave secreta.
export const SPOTIFY_CLIENT_ID = process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? '';

// Solo hace falta saber qué suena. Los controles (pausa, siguiente...) son de la versión 2.
const PERMISOS = ['user-read-currently-playing'];

const DISCOVERY = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

const URL_CANCION = 'https://api.spotify.com/v1/me/player/currently-playing?additional_types=track,episode';
const CLAVE_TOKENS = 'ascent.spotify.tokens';
export const REFRESCO_MS = 5000;

// Spotify exige que esta dirección esté dada de alta tal cual en su panel. En Expo Go depende de la
// IP del PC; si molesta, se puede fijar con EXPO_PUBLIC_SPOTIFY_REDIRECT_URI en el .env.
export function direccionRetorno(): string {
  return (
    process.env.EXPO_PUBLIC_SPOTIFY_REDIRECT_URI ||
    AuthSession.makeRedirectUri({ scheme: 'ascent', path: 'spotify' })
  );
}

// ---------- Guardado de las claves de acceso (cifradas en el móvil; en la web, en el navegador) ----------

type Tokens = { accessToken: string; refreshToken: string; expiraEn: number };

async function leerTokens(): Promise<Tokens | null> {
  try {
    const texto =
      Platform.OS === 'web' ? await AsyncStorage.getItem(CLAVE_TOKENS) : await SecureStore.getItemAsync(CLAVE_TOKENS);
    if (!texto) return null;
    const t = JSON.parse(texto);
    if (typeof t.accessToken === 'string' && typeof t.refreshToken === 'string' && typeof t.expiraEn === 'number') {
      return t as Tokens;
    }
  } catch {
    // guardado roto: se trata como no conectado
  }
  return null;
}

async function guardarTokens(t: Tokens) {
  const texto = JSON.stringify(t);
  if (Platform.OS === 'web') await AsyncStorage.setItem(CLAVE_TOKENS, texto);
  else await SecureStore.setItemAsync(CLAVE_TOKENS, texto);
}

async function borrarTokens() {
  try {
    if (Platform.OS === 'web') await AsyncStorage.removeItem(CLAVE_TOKENS);
    else await SecureStore.deleteItemAsync(CLAVE_TOKENS);
  } catch {
    // si no se puede borrar, el estado en memoria ya cuenta como desconectado
  }
}

function desdeRespuesta(r: AuthSession.TokenResponse, refreshAnterior?: string): Tokens {
  return {
    accessToken: r.accessToken,
    // Spotify a veces devuelve un refresh nuevo al refrescar y a veces no: si no, se conserva el de antes.
    refreshToken: r.refreshToken ?? refreshAnterior ?? '',
    expiraEn: ((r.issuedAt ?? Math.floor(Date.now() / 1000)) + (r.expiresIn ?? 3600)) * 1000,
  };
}

// ---------- Estado que ven las pantallas ----------

export type ErrorSpotify =
  | 'sin-acceso' // Spotify no deja a esta cuenta usar la app (no está añadida como usuario)
  | 'red'; // sin conexión o fallo temporal

export type EstadoSpotify = {
  conectado: boolean | null; // null = todavía leyendo el guardado del móvil
  cancion: CancionSpotify | null; // null = no suena nada
  error: ErrorSpotify | null;
};

const almacen = crearAlmacen<EstadoSpotify>(() => ({ conectado: null, cancion: null, error: null }));
export const estadoSpotify = almacen.leer;
export const useEstadoSpotify = almacen.usar;

function actualizar(cambios: Partial<EstadoSpotify>) {
  almacen.publicar({ ...almacen.leer(), ...cambios });
}

let tokens: Tokens | null = null;

leerTokens().then((t) => {
  // Si el usuario conectó mientras tanto, no se pisa.
  if (almacen.leer().conectado !== null) return;
  tokens = t;
  actualizar({ conectado: !!t });
});

// ---------- Conectar y desconectar ----------

export async function conectarSpotify(): Promise<{ ok: true } | { ok: false; motivo: string }> {
  if (!SPOTIFY_CLIENT_ID) {
    return { ok: false, motivo: 'Falta EXPO_PUBLIC_SPOTIFY_CLIENT_ID en el archivo .env.' };
  }
  const redirectUri = direccionRetorno();
  try {
    const peticion = new AuthSession.AuthRequest({
      clientId: SPOTIFY_CLIENT_ID,
      scopes: PERMISOS,
      redirectUri,
      usePKCE: true,
      responseType: AuthSession.ResponseType.Code,
    });
    const resultado = await peticion.promptAsync(DISCOVERY);

    if (resultado.type === 'cancel' || resultado.type === 'dismiss') {
      return { ok: false, motivo: 'Cancelaste la conexión.' };
    }
    if (resultado.type !== 'success') {
      const detalle = resultado.type === 'error' ? (resultado.params?.error_description ?? resultado.params?.error ?? '') : '';
      return {
        ok: false,
        motivo: `Spotify no ha dejado conectar. ${detalle}\n\nComprueba que esta dirección está añadida en el panel de Spotify:\n${redirectUri}`,
      };
    }

    const respuesta = await AuthSession.exchangeCodeAsync(
      {
        clientId: SPOTIFY_CLIENT_ID,
        code: resultado.params.code,
        redirectUri,
        extraParams: { code_verifier: peticion.codeVerifier ?? '' },
      },
      DISCOVERY,
    );
    tokens = desdeRespuesta(respuesta);
    await guardarTokens(tokens);
    actualizar({ conectado: true, error: null, cancion: null });
    await refrescarCancion();
    return { ok: true };
  } catch (e) {
    return { ok: false, motivo: e instanceof Error ? e.message : 'Error desconocido al conectar con Spotify.' };
  }
}

export async function desconectarSpotify() {
  tokens = null;
  await borrarTokens();
  actualizar({ conectado: false, cancion: null, error: null });
}

// ---------- Leer la canción ----------

let refrescando: Promise<string | null> | null = null;

// Devuelve una clave de acceso válida, renovándola si caduca en menos de un minuto.
async function accesoValido(): Promise<string | null> {
  if (!tokens) return null;
  if (tokens.expiraEn - Date.now() > 60_000) return tokens.accessToken;
  refrescando ??= renovar().finally(() => {
    refrescando = null;
  });
  return refrescando;
}

async function renovar(): Promise<string | null> {
  const actual = tokens;
  if (!actual) return null;
  try {
    const r = await AuthSession.refreshAsync({ clientId: SPOTIFY_CLIENT_ID, refreshToken: actual.refreshToken }, DISCOVERY);
    tokens = desdeRespuesta(r, actual.refreshToken);
    await guardarTokens(tokens);
    return tokens.accessToken;
  } catch (e) {
    // Un permiso retirado desde la cuenta de Spotify llega como invalid_grant: hay que volver a conectar.
    const texto = e instanceof Error ? `${e.name} ${e.message}` : '';
    if (/invalid_grant|invalid_client|InvalidGrant/i.test(texto)) await desconectarSpotify();
    return null;
  }
}

let pausaHasta = 0; // Spotify pide esperar tras un 429

// Pregunta a Spotify qué suena y lo publica. Nunca lanza: los fallos quedan en `error`.
export async function refrescarCancion(): Promise<void> {
  if (!tokens || Date.now() < pausaHasta) return;
  try {
    const acceso = await accesoValido();
    if (!acceso) return;
    const r = await fetch(URL_CANCION, { headers: { Authorization: `Bearer ${acceso}` } });

    if (r.status === 204) return actualizar({ cancion: null, error: null });
    if (r.status === 200) {
      const json = await r.json().catch(() => null);
      return actualizar({ cancion: cancionDesdeRespuesta(json), error: null });
    }
    if (r.status === 401) {
      // La clave dejó de valer antes de lo previsto: se fuerza una renovación en el siguiente intento.
      if (tokens) tokens = { ...tokens, expiraEn: 0 };
      return;
    }
    if (r.status === 403) return actualizar({ cancion: null, error: 'sin-acceso' });
    if (r.status === 429) {
      const espera = Number(r.headers.get('Retry-After'));
      pausaHasta = Date.now() + (Number.isFinite(espera) && espera > 0 ? espera : 30) * 1000;
      return;
    }
    actualizar({ error: 'red' });
  } catch {
    actualizar({ error: 'red' });
  }
}

// Mientras el widget está en pantalla: lee la canción cada pocos segundos y al volver a abrir la app.
// Con la app en segundo plano no pregunta nada.
export function useRefrescoSpotify() {
  const { conectado } = useEstadoSpotify();

  useEffect(() => {
    if (!conectado) return;
    let reloj: ReturnType<typeof setInterval> | null = null;
    const arrancar = () => {
      if (reloj) return;
      refrescarCancion();
      reloj = setInterval(refrescarCancion, REFRESCO_MS);
    };
    const parar = () => {
      if (reloj) clearInterval(reloj);
      reloj = null;
    };

    if (AppState.currentState === 'active') arrancar();
    const suscripcion = AppState.addEventListener('change', (estado) => (estado === 'active' ? arrancar() : parar()));
    return () => {
      suscripcion.remove();
      parar();
    };
  }, [conectado]);
}
