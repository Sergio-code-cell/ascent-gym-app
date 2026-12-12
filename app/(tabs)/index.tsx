import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { BarraMiniEntreno } from '@/components/barra-mini-entreno';
import { CifrasEntreno } from '@/components/cifras-entreno';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { mayuscula } from '@/lib/ejercicios';
import { fecha, listarEntrenos, type EntrenoGuardado } from '@/lib/historial';
import { colors, radius, spacing } from '@/lib/theme';

const PAGINA = 20;

function TarjetaEntreno({ entreno }: { entreno: EntrenoGuardado }) {
  const resto = entreno.workout_exercises.length - 3;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/entrenos/[id]', params: { id: entreno.id } })}
      style={({ pressed }) => pressed && { opacity: 0.7 }}
    >
      <Tarjeta>
        <Text style={s.nombre}>{entreno.nombre}</Text>
        <Texto apagado>{fecha(entreno.inicio)}</Texto>
        <CifrasEntreno entreno={entreno} />
        {entreno.workout_exercises.slice(0, 3).map((e) => (
          <View key={e.id} style={s.ejercicio}>
            <Image source={e.exercises?.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
            <Text style={s.ejercicioTexto} numberOfLines={1}>
              {e.workout_sets.length} × {mayuscula(e.exercises?.nombre ?? 'Ejercicio')}
            </Text>
          </View>
        ))}
        {resto > 0 && <Texto apagado>{resto === 1 ? 'Y 1 ejercicio más' : `Y ${resto} ejercicios más`}</Texto>}
      </Tarjeta>
    </Pressable>
  );
}

// Inicio: las carpetas de rutinas (más adelante) y el feed de tus entrenos.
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
      setError(e?.message ?? String(e));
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
          <Tarjeta estilo={s.vacio}>
            <Ionicons name="folder-open-outline" size={28} color={colors.textMuted} />
            <Texto apagado>Aún no tienes carpetas ni rutinas.</Texto>
          </Tarjeta>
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
  nombre: { color: colors.text, fontSize: 17, fontWeight: '800' },
  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  miniatura: { width: 36, height: 36, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  ejercicioTexto: { flex: 1, color: colors.text, fontSize: 15 },
});
