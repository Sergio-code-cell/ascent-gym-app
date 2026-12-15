import { Image } from 'expo-image';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CifrasEntreno } from '@/components/cifras-entreno';
import { Medalla } from '@/components/medalla';
import { ResumenMedallas } from '@/components/tarjeta-entreno';
import { Boton, Tarjeta, Texto, Titulo } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import { mayuscula } from '@/lib/ejercicios';
import { borrarEntreno, fecha, obtenerEntreno, textoSerie, type EntrenoGuardado } from '@/lib/historial';
import { colors, radius, spacing } from '@/lib/theme';
import { mensajeError } from '@/lib/errores';

const LETRA_TIPO: Record<string, string> = { calentamiento: 'W', dropset: 'D', fallo: 'F' };
const COLOR_TIPO: Record<string, string> = { calentamiento: colors.pr, dropset: colors.dropset, fallo: colors.danger };

function letraGrupo(grupos: number[], grupo: number) {
  return String.fromCharCode(65 + grupos.indexOf(grupo));
}

export default function DetalleEntreno() {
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
      <View style={{ gap: spacing.xs }}>
        <Titulo>{entreno.nombre}</Titulo>
        <Texto apagado>{fecha(entreno.inicio)}</Texto>
      </View>
      <CifrasEntreno entreno={entreno} />
      <ResumenMedallas entreno={entreno} />
      {entreno.notas && <Texto>{entreno.notas}</Texto>}

      {(() => {
        const grupos = [
          ...new Set(entreno.workout_exercises.map((e) => e.superserie).filter((g): g is number => !!g)),
        ];
        return entreno.workout_exercises.map((e) => (
          <Tarjeta key={e.id}>
            {e.superserie != null && <Texto apagado>Superserie {letraGrupo(grupos, e.superserie)}</Texto>}
            <Pressable
              onPress={() => router.push({ pathname: '/ejercicios/[id]', params: { id: e.exercise_id } })}
              style={s.ejercicio}
            >
              <Image source={e.exercises?.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
              <Text style={s.nombre}>{mayuscula(e.exercises?.nombre ?? 'Ejercicio')}</Text>
            </Pressable>
            {e.notas && <Texto apagado>{e.notas}</Texto>}
            {e.workout_sets.map((serie, i) => (
              <View key={serie.orden} style={s.serie}>
                <Text style={[s.numero, serie.tipo_serie !== 'normal' && { color: COLOR_TIPO[serie.tipo_serie] }]}>
                  {serie.tipo_serie !== 'normal' ? LETRA_TIPO[serie.tipo_serie] : i + 1}
                </Text>
                <Text style={s.marca}>{textoSerie(serie)}</Text>
                {serie.es_pr && <Medalla tipo="pr" />}
                {serie.es_rec && <Medalla tipo="rec" />}
              </View>
            ))}
          </Tarjeta>
        ));
      })()}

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
    backgroundColor: colors.silver,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  editarTexto: { color: colors.bg, fontSize: 15, fontWeight: '800' },
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.bg },
  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  miniatura: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  nombre: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  serie: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  numero: { width: 24, textAlign: 'center', color: colors.textMuted, fontWeight: '800' },
  marca: { color: colors.text, fontSize: 15 },
});
