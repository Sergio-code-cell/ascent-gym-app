import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BotonFila, FilaPersona } from '@/components/fila-persona';
import { Boton, Tarjeta, Texto } from '@/components/ui';
import {
  aceptarSolicitud,
  borrarAmistad,
  buscarPersonas,
  cargarAmistades,
  enviarSolicitud,
  type Amistades,
  type ResultadoBusqueda,
} from '@/lib/amigos';
import { limpiarBusqueda, MIN_BUSQUEDA } from '@/lib/amigos-util';
import { avisar } from '@/lib/avisos';
import { mensajeError } from '@/lib/errores';
import { colors, radius, spacing } from '@/lib/theme';

// Amigos: buscar gente por su nombre de usuario, responder solicitudes y ver tu lista.
export default function Amigos() {
  const [amistades, setAmistades] = useState<Amistades | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [resultados, setResultados] = useState<ResultadoBusqueda[] | null>(null);
  const [errorBusqueda, setErrorBusqueda] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null); // id de la persona con una acción en marcha
  const busqueda = useRef(0);

  const cargar = useCallback(async () => {
    try {
      setAmistades(await cargarAmistades());
      setError(null);
    } catch (e: any) {
      setError(mensajeError(e));
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar])
  );

  const buscado = limpiarBusqueda(texto);
  const buscando = buscado.length >= MIN_BUSQUEDA;
  const filas = amistades?.filas;

  // Busca un momento después de dejar de escribir. También se repite al cambiar tus amistades (para actualizar los botones).
  useEffect(() => {
    if (!buscando || !filas) {
      setResultados(null);
      setErrorBusqueda(null);
      return;
    }
    const numero = ++busqueda.current;
    const espera = setTimeout(async () => {
      try {
        const lista = await buscarPersonas(buscado, filas);
        if (numero !== busqueda.current) return;
        setResultados(lista);
        setErrorBusqueda(null);
      } catch (e: any) {
        if (numero === busqueda.current) setErrorBusqueda(mensajeError(e));
      }
    }, 350);
    return () => clearTimeout(espera);
  }, [buscado, buscando, filas]);

  // Hace un cambio, vuelve a cargar la lista y avisa si falla.
  async function ejecutar(quien: string, accion: () => Promise<unknown>, fallo: string) {
    setOcupado(quien);
    try {
      await accion();
      await cargar();
    } catch (e: any) {
      avisar(fallo, mensajeError(e));
      await cargar();
    } finally {
      setOcupado(null);
    }
  }

  const abrir = (id: string) => router.push({ pathname: '/amigos/[id]', params: { id } });

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido} keyboardShouldPersistTaps="handled">
      <View style={s.buscador}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={texto}
          onChangeText={setTexto}
          placeholder="Buscar por nombre de usuario"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          maxLength={21}
          accessibilityLabel="Buscar personas por nombre de usuario"
          style={s.input}
        />
      </View>

      {error && !amistades ? (
        <Tarjeta>
          <Texto>No se pudieron cargar tus amigos.</Texto>
          <Texto apagado>{error}</Texto>
          <Boton titulo="Reintentar" variante="secundario" onPress={cargar} />
        </Tarjeta>
      ) : !amistades ? (
        <ActivityIndicator color={colors.text} />
      ) : buscando ? (
        <View style={s.seccion}>
          {errorBusqueda ? (
            <Texto apagado>{errorBusqueda}</Texto>
          ) : !resultados ? (
            <ActivityIndicator color={colors.text} />
          ) : resultados.length === 0 ? (
            <Tarjeta estilo={s.vacio}>
              <Ionicons name="person-outline" size={28} color={colors.textMuted} />
              <Texto apagado>No hay nadie con un nombre de usuario que empiece por «{buscado}».</Texto>
            </Tarjeta>
          ) : (
            resultados.map(({ perfil, amistad, filaId }) => (
              <FilaPersona
                key={perfil.id}
                perfil={perfil}
                onPress={() => abrir(perfil.id)}
                derecha={
                  amistad === 'ninguna' ? (
                    <BotonFila
                      texto="Añadir"
                      principal
                      deshabilitado={ocupado === perfil.id}
                      onPress={() => ejecutar(perfil.id, () => enviarSolicitud(perfil.id), 'No se pudo enviar la solicitud')}
                    />
                  ) : amistad === 'recibida' && filaId ? (
                    <BotonFila
                      texto="Aceptar"
                      principal
                      deshabilitado={ocupado === perfil.id}
                      onPress={() => ejecutar(perfil.id, () => aceptarSolicitud(filaId), 'No se pudo aceptar la solicitud')}
                    />
                  ) : (
                    <Text style={s.estado}>{amistad === 'amigos' ? 'Amigos' : 'Enviada'}</Text>
                  )
                }
              />
            ))
          )}
        </View>
      ) : (
        <>
          {amistades.recibidas.length > 0 && (
            <View style={s.seccion}>
              <Text style={s.titulo}>Solicitudes recibidas ({amistades.recibidas.length})</Text>
              {amistades.recibidas.map((r) => (
                <FilaPersona
                  key={r.id}
                  perfil={r.perfil}
                  onPress={() => abrir(r.perfil.id)}
                  derecha={
                    <View style={s.acciones}>
                      <BotonFila
                        texto="Aceptar"
                        principal
                        deshabilitado={ocupado === r.id}
                        onPress={() => ejecutar(r.id, () => aceptarSolicitud(r.id), 'No se pudo aceptar la solicitud')}
                      />
                      <BotonFila
                        texto="Rechazar"
                        deshabilitado={ocupado === r.id}
                        onPress={() => ejecutar(r.id, () => borrarAmistad(r.id), 'No se pudo rechazar la solicitud')}
                      />
                    </View>
                  }
                />
              ))}
            </View>
          )}

          <View style={s.seccion}>
            <Text style={s.titulo}>Tus amigos ({amistades.amigos.length})</Text>
            {amistades.amigos.length === 0 ? (
              <Tarjeta estilo={s.vacio}>
                <Ionicons name="people-outline" size={28} color={colors.textMuted} />
                <Texto apagado>Todavía no tienes amigos. Busca arriba su nombre de usuario y envíales una solicitud.</Texto>
              </Tarjeta>
            ) : (
              amistades.amigos.map((a) => <FilaPersona key={a.id} perfil={a.perfil} onPress={() => abrir(a.perfil.id)} />)
            )}
          </View>

          {amistades.enviadas.length > 0 && (
            <View style={s.seccion}>
              <Text style={s.titulo}>Solicitudes enviadas</Text>
              {amistades.enviadas.map((r) => (
                <FilaPersona
                  key={r.id}
                  perfil={r.perfil}
                  onPress={() => abrir(r.perfil.id)}
                  derecha={
                    <BotonFila
                      texto="Cancelar"
                      deshabilitado={ocupado === r.id}
                      onPress={() => ejecutar(r.id, () => borrarAmistad(r.id), 'No se pudo cancelar la solicitud')}
                    />
                  }
                />
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, paddingBottom: spacing.xxl * 2, gap: spacing.lg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 48,
  },
  input: { flex: 1, color: colors.text, fontSize: 16, height: '100%' },
  seccion: { gap: spacing.sm },
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  vacio: { alignItems: 'center', paddingVertical: spacing.xl },
  estado: { color: colors.textMuted, fontSize: 14, fontWeight: '700' },
  acciones: { flexDirection: 'row', gap: spacing.xs },
});
