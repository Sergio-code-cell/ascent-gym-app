import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { BarraMiniEntreno } from '@/components/barra-mini-entreno';
import { ListaRutinas } from '@/components/lista-rutinas';
import { TarjetaEntreno } from '@/components/tarjeta-entreno';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { listarEntrenos, type EntrenoGuardado } from '@/lib/historial';
import { colors, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

const PAGINA = 20;

// Inicio: tus rutinas (para empezarlas; se crean en Entrenamiento) y el feed de tus entrenos.
export default function Inicio() {
  const [entrenos, setEntrenos] = useState<EntrenoGuardado[]>([]);
  const [limite, setLimite] = useState(PAGINA);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      setEntrenos(await listarEntrenos(limite));
      setError(null);
    } catch (e: any) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }, [limite]);

  // Se actualiza cada vez que se vuelve a esta pestaña.
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  async function refrescar() {
    setRefrescando(true);
    await cargar();
    setRefrescando(false);
  }

  return (
    <FlatList
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={s.contenido}
      data={entrenos}
      keyExtractor={(e) => e.id}
      renderItem={({ item }) => <TarjetaEntreno entreno={item} />}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} tintColor={colors.text} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        // Solo hay más si la última página llegó llena.
        if (entrenos.length >= limite) setLimite(limite + PAGINA);
      }}
      ListHeaderComponent={
        <View style={s.cabecera}>
          <Image source={require('@/assets/logo-horizontal.png')} style={s.logo} contentFit="contain" />
          <BarraMiniEntreno />
          <Text style={s.seccion}>Rutinas</Text>
          <ListaRutinas modo="inicio" />
          <Text style={s.seccion}>Tus entrenamientos</Text>
          {error && (
            <Tarjeta>
              <Texto>No se pudieron cargar tus entrenos.</Texto>
              <Texto apagado>{error}</Texto>
              <Boton titulo="Reintentar" variante="secundario" onPress={cargar} />
            </Tarjeta>
          )}
        </View>
      }
      ListEmptyComponent={
        cargando ? (
          <ActivityIndicator color={colors.text} />
        ) : error ? undefined : (
          <Tarjeta estilo={s.vacio}>
            <Ionicons name="trending-up-outline" size={28} color={colors.textMuted} />
            <Texto apagado>Cuando termines un entreno aparecerá aquí.</Texto>
          </Tarjeta>
        )
      }
    />
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  cabecera: { gap: spacing.md },
  logo: { width: 180, height: 40, marginBottom: spacing.sm },
  seccion: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: spacing.sm },
  vacio: { alignItems: 'center', paddingVertical: spacing.xl },
});
