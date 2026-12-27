import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import { aceptarSolicitud, borrarAmistad, cargarAmistades, cargarPerfilAmigo, enviarSolicitud } from '@/lib/amigos';
import { amistadCon, nombreDe, type Categoria, type FilaAmistad, type PerfilAmigo } from '@/lib/amigos-util';
import { avisar, confirmar } from '@/lib/avisos';
import { useAuth } from '@/lib/auth';
import { mensajeError } from '@/lib/errores';
import { colors, radius, spacing } from '@/lib/theme';

const SECCIONES: { clave: Categoria; titulo: string; descripcion: string; icono: keyof typeof Ionicons.glyphMap }[] = [
  { clave: 'entrenos', titulo: 'Entrenos', descripcion: 'Sus entrenamientos, uno a uno', icono: 'barbell-outline' },
  { clave: 'estadisticas', titulo: 'Estadísticas', descripcion: 'Tonelaje, series y reparto por músculo', icono: 'bar-chart-outline' },
  { clave: 'records', titulo: 'Récords', descripcion: 'Sus mejores marcas de cada ejercicio', icono: 'trophy-outline' },
  { clave: 'rutinas', titulo: 'Rutinas', descripcion: 'Las rutinas que tiene guardadas', icono: 'list-outline' },
  { clave: 'cuerpo', titulo: 'Peso y medidas', descripcion: 'Cómo evoluciona su cuerpo', icono: 'body-outline' },
];

// El perfil de otra persona: cómo estáis y, si sois amigos, lo que te deja ver.
export default function PerfilAmigoPantalla() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAuth();
  const [perfil, setPerfil] = useState<PerfilAmigo | null | undefined>(undefined); // undefined = cargando, null = no existe
  const [fila, setFila] = useState<FilaAmistad | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [datos, amistades] = await Promise.all([cargarPerfilAmigo(id), cargarAmistades()]);
      setPerfil(datos);
      setFila(session ? amistadCon(session.user.id, id, amistades.filas).fila : null);
      setError(null);
    } catch (e: any) {
      setError(mensajeError(e));
    }
  }, [id, session]);

  // Se actualiza al volver de una sección (por si la otra persona cambió su privacidad).
  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  async function ejecutar(accion: () => Promise<unknown>, fallo: string) {
    setOcupado(true);
    try {
      await accion();
    } catch (e: any) {
      avisar(fallo, mensajeError(e));
    }
    await cargar();
    setOcupado(false);
  }

  if (error && !perfil) {
    return (
      <View style={s.centrado}>
        <Texto>No se pudo cargar este perfil.</Texto>
        <Texto apagado>{error}</Texto>
        <Boton titulo="Reintentar" variante="secundario" onPress={cargar} estilo={{ alignSelf: 'stretch' }} />
      </View>
    );
  }
  if (perfil === undefined) {
    return (
      <View style={s.centrado}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }
  if (perfil === null) {
    return (
      <View style={s.centrado}>
        <Ionicons name="person-outline" size={40} color={colors.textMuted} />
        <Texto apagado>Esta persona no existe.</Texto>
      </View>
    );
  }

  const nombre = nombreDe(perfil);
  const amigos = perfil.amistad === 'amigos';

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Stack.Screen options={{ title: nombre }} />
      <View style={s.cabecera}>
        <Avatar nombre={nombre} url={perfil.avatar_url} />
        <View style={{ flex: 1 }}>
          <Text style={s.nombre} numberOfLines={1}>
            {nombre}
          </Text>
          <Texto apagado>@{perfil.username}</Texto>
          {perfil.total_entrenos != null && (
            <Texto apagado>{perfil.total_entrenos === 1 ? '1 entreno' : `${perfil.total_entrenos} entrenos`}</Texto>
          )}
        </View>
      </View>

      {perfil.amistad === 'ninguna' && (
        <Boton
          titulo="Enviar solicitud de amistad"
          cargando={ocupado}
          onPress={() => ejecutar(() => enviarSolicitud(perfil.id), 'No se pudo enviar la solicitud')}
        />
      )}
      {perfil.amistad === 'enviada' && fila && (
        <Tarjeta>
          <Texto>Solicitud enviada. Cuando {nombre} la acepte podrás ver lo que comparte con sus amigos.</Texto>
          <Boton
            titulo="Cancelar solicitud"
            variante="secundario"
            cargando={ocupado}
            onPress={() => ejecutar(() => borrarAmistad(fila.id), 'No se pudo cancelar la solicitud')}
          />
        </Tarjeta>
      )}
      {perfil.amistad === 'recibida' && fila && (
        <Tarjeta>
          <Texto>{nombre} quiere ser tu amigo. Si aceptas, os veréis lo que cada uno comparta con sus amigos.</Texto>
          <Boton
            titulo="Aceptar solicitud"
            cargando={ocupado}
            onPress={() => ejecutar(() => aceptarSolicitud(fila.id), 'No se pudo aceptar la solicitud')}
          />
          <Boton
            titulo="Rechazar"
            variante="secundario"
            cargando={ocupado}
            onPress={() => ejecutar(() => borrarAmistad(fila.id), 'No se pudo rechazar la solicitud')}
          />
        </Tarjeta>
      )}

      {amigos ? (
        <View style={{ gap: spacing.sm }}>
          {SECCIONES.map((sec) => {
            const permitido = perfil.permisos[sec.clave];
            return (
              <Pressable
                key={sec.clave}
                accessibilityRole="button"
                onPress={() =>
                  permitido
                    ? router.push({ pathname: '/amigos/seccion', params: { id: perfil.id, seccion: sec.clave, nombre } })
                    : avisar('Privado', `${nombre} no comparte esto con sus amigos.`)
                }
                style={[s.enlace, !permitido && { opacity: 0.6 }]}
              >
                <Ionicons name={sec.icono} size={22} color={permitido ? colors.accent : colors.textMuted} />
                <View style={{ flex: 1 }}>
                  <Text style={s.enlaceTitulo}>{sec.titulo}</Text>
                  <Text style={s.enlaceTexto}>{permitido ? sec.descripcion : `${nombre} no lo comparte`}</Text>
                </View>
                <Ionicons name={permitido ? 'chevron-forward' : 'lock-closed'} size={permitido ? 20 : 18} color={colors.textMuted} />
              </Pressable>
            );
          })}
          <Boton
            titulo="Dejar de ser amigo"
            variante="peligro"
            cargando={ocupado}
            onPress={() =>
              fila &&
              confirmar(
                'Dejar de ser amigo',
                `Dejaréis de veros vuestros entrenos y estadísticas. Podéis volver a haceros amigos enviando otra solicitud.`,
                'Dejar de ser amigo',
                () => ejecutar(() => borrarAmistad(fila.id), 'No se pudo borrar la amistad')
              )
            }
          />
        </View>
      ) : (
        <Tarjeta estilo={s.privado}>
          <Ionicons name="lock-closed-outline" size={28} color={colors.textMuted} />
          <Texto apagado>Hazte amigo de {nombre} para ver sus entrenos y estadísticas, según lo que comparta.</Texto>
        </Tarjeta>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl, backgroundColor: colors.bg },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  nombre: { color: colors.text, fontSize: 22, fontWeight: '800' },
  privado: { alignItems: 'center', paddingVertical: spacing.xl },
  enlace: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  enlaceTitulo: { color: colors.text, fontSize: 16, fontWeight: '700' },
  enlaceTexto: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
});
