import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { DetalleEntreno } from '@/components/detalle-entreno';
import { Boton, Texto } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import { borrarEntreno, obtenerEntreno, type EntrenoGuardado } from '@/lib/historial';
import { colors, margenCabecera, radius, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

export default function PantallaEntreno() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entreno, setEntreno] = useState<EntrenoGuardado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  // Se recarga al volver de editarlo.
  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      obtenerEntreno(id)
        .then((e) => {
          if (vigente) setEntreno(e);
        })
        .catch((e) => {
          if (vigente) setError(mensajeError(e));
        });
      return () => {
        vigente = false;
      };
    }, [id])
  );

  async function borrar() {
    setBorrando(true);
    try {
      const recordsAlDia = await borrarEntreno(id);
      router.back();
      if (!recordsAlDia) {
        avisar(
          'Entreno borrado',
          'No se pudieron actualizar los récords de sus ejercicios. Pueden mostrarse mal hasta que edites o borres otro entreno con esos ejercicios.'
        );
      }
    } catch (e: any) {
      avisar('No se pudo borrar', mensajeError(e));
      setBorrando(false);
    }
  }

  if (!entreno) {
    return (
      <View style={s.centrado}>
        {error ? <Texto apagado>{error}</Texto> : <ActivityIndicator color={colors.text} />}
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: '/entrenos/editar', params: { id: entreno.id } })}
              accessibilityLabel="Editar entreno"
              style={s.editar}
            >
              <Text style={s.editarTexto}>Editar</Text>
            </Pressable>
          ),
        }}
      />
      <DetalleEntreno entreno={entreno} />

      <Boton
        titulo="Guardar como rutina"
        variante="secundario"
        onPress={() => router.push({ pathname: '/rutinas/editor', params: { desdeEntreno: entreno.id } })}
      />
      <Boton
        titulo="Borrar entreno"
        variante="peligro"
        cargando={borrando}
        onPress={() => confirmar('Borrar entreno', 'No se puede deshacer.', 'Borrar', borrar)}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  editar: {
    marginRight: margenCabecera,
    backgroundColor: colors.silver,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  editarTexto: { color: colors.bg, fontSize: 15, fontWeight: '800' },
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.bg },
});
