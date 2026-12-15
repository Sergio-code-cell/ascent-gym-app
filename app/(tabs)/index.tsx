import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { BarraMiniEntreno } from '@/components/barra-mini-entreno';
import { ListaRutinas } from '@/components/lista-rutinas';
import { TarjetaEntreno } from '@/components/tarjeta-entreno';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { actividadDeAmigos, cargarAmistades, type EntrenoDeAmigo } from '@/lib/amigos';
import { listarEntrenos, type EntrenoGuardado } from '@/lib/historial';
import { colors, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

const PAGINA = 20;
const ACTIVIDAD_INICIAL = 3; // entrenos de amigos que se ven al principio
const ACTIVIDAD_MAS = 5;

// Inicio: tus rutinas (para empezarlas; se crean en Entrenamiento) y el feed de tus entrenos.
export default function Inicio() {
  const [entrenos, setEntrenos] = useState<EntrenoGuardado[]>([]);
  const [limite, setLimite] = useState(PAGINA);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Amigos: cuántos tienes, solicitudes sin responder y sus últimos entrenos.
  const [amigos, setAmigos] = useState<{ amigos: number; solicitudes: number } | null>(null);
  const [actividad, setActividad] = useState<EntrenoDeAmigo[]>([]);
  const [limiteActividad, setLimiteActividad] = useState(ACTIVIDAD_INICIAL);
  const [errorAmigos, setErrorAmigos] = useState<string | null>(null);

  const cargarAmigos = useCallback(async () => {
    try {
      const a = await cargarAmistades();
      setAmigos({ amigos: a.amigos.length, solicitudes: a.recibidas.length });
      setActividad(a.amigos.length > 0 ? await actividadDeAmigos(limiteActividad) : []);
      setErrorAmigos(null);
    } catch (e: any) {
      setErrorAmigos(mensajeError(e));
    }
  }, [limiteActividad]);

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
      cargarAmigos();
    }, [cargar, cargarAmigos])
  );

  async function refrescar() {
    setRefrescando(true);
    await Promise.all([cargar(), cargarAmigos()]);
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
          <View style={s.filaLogo}>
            <Image source={require('@/assets/logo-horizontal.png')} style={s.logo} contentFit="contain" />
            <Pressable
              onPress={() => router.push('/amigos')}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={amigos?.solicitudes ? `Amigos, ${amigos.solicitudes} solicitudes sin responder` : 'Amigos'}
              style={s.botonAmigos}
            >
              <Ionicons name="people-outline" size={26} color={colors.text} />
              {!!amigos?.solicitudes && (
                <View style={s.insignia}>
                  <Text style={s.insigniaTexto}>{amigos.solicitudes > 9 ? '9+' : amigos.solicitudes}</Text>
                </View>
              )}
            </Pressable>
          </View>
          <BarraMiniEntreno />
          <Text style={s.seccion}>Rutinas</Text>
          <ListaRutinas modo="inicio" />

          {amigos && amigos.solicitudes > 0 && (
            <Pressable onPress={() => router.push('/amigos')} accessibilityRole="button">
              <Tarjeta>
                <Text style={s.avisoTitulo}>
                  {amigos.solicitudes === 1 ? 'Tienes 1 solicitud de amistad' : `Tienes ${amigos.solicitudes} solicitudes de amistad`}
                </Text>
                <Texto apagado>Toca para verla.</Texto>
              </Tarjeta>
            </Pressable>
          )}
          <View style={s.cabeceraSeccion}>
            <Text style={s.seccion}>Amigos</Text>
            <Pressable onPress={() => router.push('/amigos')} hitSlop={10} accessibilityRole="button">
              <Text style={s.enlace}>{amigos && amigos.amigos > 0 ? 'Ver amigos' : 'Buscar amigos'}</Text>
            </Pressable>
          </View>
          {errorAmigos ? (
            <Texto apagado>No se pudo cargar la actividad de tus amigos. {errorAmigos}</Texto>
          ) : amigos && amigos.amigos === 0 ? (
            <Tarjeta estilo={s.vacio}>
              <Ionicons name="people-outline" size={28} color={colors.textMuted} />
              <Texto apagado>Añade a tus amigos para ver sus entrenos aquí y que ellos vean los tuyos.</Texto>
              <Boton titulo="Buscar amigos" variante="secundario" onPress={() => router.push('/amigos')} estilo={{ alignSelf: 'stretch' }} />
            </Tarjeta>
          ) : amigos && actividad.length === 0 ? (
            <Texto apagado>Tus amigos todavía no han compartido ningún entreno.</Texto>
          ) : (
            <>
              {actividad.map((e) => (
                <TarjetaEntreno key={e.id} entreno={e} de={e.usuario} />
              ))}
              {/* Solo hay más si la última página llegó llena. */}
              {actividad.length >= limiteActividad && limiteActividad < 30 && (
                <Boton titulo="Ver más actividad" variante="secundario" onPress={() => setLimiteActividad(limiteActividad + ACTIVIDAD_MAS)} />
              )}
            </>
          )}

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
  filaLogo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  logo: { width: 180, height: 40 },
  botonAmigos: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  insignia: {
    position: 'absolute',
    top: 0,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insigniaTexto: { color: colors.text, fontSize: 11, fontWeight: '800' },
  avisoTitulo: { color: colors.text, fontSize: 16, fontWeight: '800' },
  cabeceraSeccion: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  enlace: { color: colors.accent, fontSize: 15, fontWeight: '700', marginTop: spacing.sm },
  seccion: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: spacing.sm },
  vacio: { alignItems: 'center', paddingVertical: spacing.xl },
});
