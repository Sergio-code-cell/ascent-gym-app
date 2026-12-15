import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { DetalleEntreno } from '@/components/detalle-entreno';
import { Boton, Texto } from '@/components/ui';
import { entrenoDeAmigo, sinPermiso, type EntrenoDeAmigo } from '@/lib/amigos';
import { nombreDe } from '@/lib/amigos-util';
import { mensajeError } from '@/lib/errores';
import { colors, spacing } from '@/lib/theme';

// Un entreno de un amigo, solo para verlo.
export default function EntrenoDeUnAmigo() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entreno, setEntreno] = useState<EntrenoDeAmigo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [privado, setPrivado] = useState(false);

  const cargar = useCallback(() => {
    let vigente = true;
    entrenoDeAmigo(id)
      .then((e) => {
        if (!vigente) return;
        setEntreno(e);
        setPrivado(false);
        setError(null);
      })
      .catch((e) => {
        if (!vigente) return;
        if (sinPermiso(e)) setPrivado(true);
        else setError(mensajeError(e));
      });
    return () => {
      vigente = false;
    };
  }, [id]);

  useFocusEffect(cargar);

  if (privado) {
    return (
      <View style={s.centrado}>
        <Ionicons name="lock-closed-outline" size={40} color={colors.textMuted} />
        <Texto apagado>Este entreno ya no está disponible para ti.</Texto>
      </View>
    );
  }
  if (!entreno) {
    return (
      <View style={s.centrado}>
        {error ? (
          <>
            <Texto>No se pudo cargar el entreno.</Texto>
            <Texto apagado>{error}</Texto>
            <Boton titulo="Reintentar" variante="secundario" onPress={cargar} estilo={{ alignSelf: 'stretch' }} />
          </>
        ) : (
          <ActivityIndicator color={colors.text} />
        )}
      </View>
    );
  }

  const autor = entreno.usuario;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Pressable
        onPress={() => router.push({ pathname: '/amigos/[id]', params: { id: autor.id } })}
        accessibilityRole="button"
        accessibilityLabel={`Perfil de ${nombreDe(autor)}`}
        style={s.autor}
      >
        <Avatar nombre={nombreDe(autor)} url={autor.avatar_url} tamano={40} />
        <View style={{ flex: 1 }}>
          <Text style={s.autorNombre} numberOfLines={1}>
            {nombreDe(autor)}
          </Text>
          <Text style={s.autorUsuario}>@{autor.username}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
      <DetalleEntreno entreno={entreno} soloLectura />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.bg },
  autor: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  autorNombre: { color: colors.text, fontSize: 16, fontWeight: '700' },
  autorUsuario: { color: colors.textMuted, fontSize: 13 },
});
