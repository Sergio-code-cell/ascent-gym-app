import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Boton, Tarjeta } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import {
  SPOTIFY_CLIENT_ID,
  conectarSpotify,
  desconectarSpotify,
  direccionRetorno,
  useEstadoSpotify,
} from '@/lib/spotify';
import { colors, spacing } from '@/lib/theme';

// En el Perfil: conectar o desconectar la cuenta de Spotify para ver la canción durante el entreno.
export function AjustesSpotify() {
  const { conectado, error } = useEstadoSpotify();
  const [conectando, setConectando] = useState(false);

  async function conectar() {
    setConectando(true);
    const r = await conectarSpotify();
    setConectando(false);
    if (!r.ok) avisar('No se pudo conectar Spotify', r.motivo);
  }

  function desconectar() {
    confirmar('Desconectar Spotify', 'Ya no se verá la canción en el entreno.', 'Desconectar', () => {
      desconectarSpotify();
    });
  }

  return (
    <Tarjeta>
      <Text style={s.titulo}>Spotify</Text>
      <Text style={s.nota}>Enseña en el entreno la canción que suena. Solo lee lo que suena, no controla la música.</Text>

      {!SPOTIFY_CLIENT_ID ? (
        <Text style={s.aviso}>Falta EXPO_PUBLIC_SPOTIFY_CLIENT_ID en el archivo .env (paso 9.1).</Text>
      ) : conectado === null ? null : conectado ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[s.estado, error === 'sin-acceso' && { color: colors.danger }]}>
            {error === 'sin-acceso' ? 'Conectado, pero Spotify no deja a tu cuenta usar Ascent' : 'Conectado'}
          </Text>
          <Boton titulo="Desconectar" variante="secundario" onPress={desconectar} />
        </View>
      ) : (
        <Boton titulo="Conectar con Spotify" onPress={conectar} cargando={conectando} />
      )}

      {__DEV__ && SPOTIFY_CLIENT_ID !== '' && (
        <Text style={s.tecnico} selectable>
          Dirección de retorno (debe estar en el panel de Spotify): {direccionRetorno()}
        </Text>
      )}
    </Tarjeta>
  );
}

const s = StyleSheet.create({
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  nota: { color: colors.textMuted, fontSize: 13 },
  estado: { color: colors.rec, fontSize: 15, fontWeight: '700' },
  aviso: { color: colors.pr, fontSize: 13 },
  tecnico: { color: colors.textMuted, fontSize: 11, marginTop: spacing.xs },
});
