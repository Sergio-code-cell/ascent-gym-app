import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { useEstadoSpotify, useRefrescoSpotify } from '@/lib/spotify';
import { colors, radius, spacing } from '@/lib/theme';

const VERDE_SPOTIFY = '#1DB954';

// En la pantalla de entreno: la canción que suena en Spotify. Solo se ve si hay cuenta conectada
// (se conecta en el Perfil) y no tiene controles: solo informa.
export function WidgetSpotify() {
  useRefrescoSpotify();
  const { conectado, cancion, error } = useEstadoSpotify();

  if (!conectado) return null;

  let titulo = 'No suena nada';
  let detalle: string | null = null;
  if (error === 'sin-acceso') {
    titulo = 'Spotify no te deja usar Ascent';
    detalle = 'Tu cuenta tiene que estar añadida como usuario en el panel de Spotify.';
  } else if (cancion) {
    titulo = cancion.titulo;
    detalle = cancion.artistas || null;
  } else if (error === 'red') {
    titulo = 'Sin conexión con Spotify';
  }

  const enPausa = !!cancion && !cancion.reproduciendo && !error;

  return (
    <View style={s.widget} accessibilityLabel={detalle ? `Spotify: ${titulo}, ${detalle}` : `Spotify: ${titulo}`}>
      {cancion?.imagen && !error ? (
        <Image source={{ uri: cancion.imagen }} style={s.caratula} contentFit="cover" />
      ) : (
        <View style={[s.caratula, s.sinCaratula]}>
          <MaterialCommunityIcons name="spotify" size={22} color={VERDE_SPOTIFY} />
        </View>
      )}
      <View style={s.textos}>
        <Text style={[s.titulo, !cancion && { color: colors.textMuted }]} numberOfLines={1}>
          {titulo}
        </Text>
        {detalle && (
          <Text style={s.detalle} numberOfLines={1}>
            {detalle}
          </Text>
        )}
      </View>
      {enPausa ? (
        <Ionicons name="pause" size={18} color={colors.textMuted} />
      ) : (
        <MaterialCommunityIcons name="spotify" size={22} color={cancion && !error ? VERDE_SPOTIFY : colors.textMuted} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  widget: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.md,
    marginTop: spacing.sm,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  caratula: { width: 44, height: 44, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
  sinCaratula: { alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1 },
  titulo: { color: colors.text, fontSize: 14, fontWeight: '800' },
  detalle: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
});
