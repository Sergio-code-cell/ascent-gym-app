import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { CifrasEntreno } from '@/components/cifras-entreno';
import { Boton, Tarjeta, Texto, Titulo } from '@/components/ui';
import { avisar, confirmar } from '@/lib/avisos';
import { mayuscula } from '@/lib/ejercicios';
import { borrarEntreno, fecha, obtenerEntreno, type EntrenoGuardado } from '@/lib/historial';
import { colors, radius, spacing } from '@/lib/theme';

export default function DetalleEntreno() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [entreno, setEntreno] = useState<EntrenoGuardado | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  useEffect(() => {
    obtenerEntreno(id)
      .then(setEntreno)
      .catch((e) => setError(e?.message ?? String(e)));
  }, [id]);

  async function borrar() {
    setBorrando(true);
    try {
      await borrarEntreno(id);
      router.back();
    } catch (e: any) {
      avisar('No se pudo borrar', e?.message ?? String(e));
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
      <View style={{ gap: spacing.xs }}>
        <Titulo>{entreno.nombre}</Titulo>
        <Texto apagado>{fecha(entreno.inicio)}</Texto>
      </View>
      <CifrasEntreno entreno={entreno} />
      {entreno.notas && <Texto>{entreno.notas}</Texto>}

      {entreno.workout_exercises.map((e) => (
        <Tarjeta key={e.id}>
          <Pressable
            onPress={() => router.push({ pathname: '/ejercicios/[id]', params: { id: e.exercise_id } })}
            style={s.ejercicio}
          >
            <Image source={e.exercises?.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
            <Text style={s.nombre}>{mayuscula(e.exercises?.nombre ?? 'Ejercicio')}</Text>
          </Pressable>
          {e.workout_sets.map((serie, i) => (
            <View key={serie.orden} style={s.serie}>
              <Text style={s.numero}>{i + 1}</Text>
              <Text style={s.marca}>
                {Number(serie.peso_kg ?? 0).toLocaleString('es-ES')} kg × {serie.reps}
              </Text>
            </View>
          ))}
        </Tarjeta>
      ))}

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
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, backgroundColor: colors.bg },
  ejercicio: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  miniatura: { width: 40, height: 40, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  nombre: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '800' },
  serie: { flexDirection: 'row', gap: spacing.lg },
  numero: { width: 24, textAlign: 'center', color: colors.textMuted, fontWeight: '800' },
  marca: { color: colors.text, fontSize: 15 },
});
