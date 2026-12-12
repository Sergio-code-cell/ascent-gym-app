import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Tarjeta, Texto, Titulo } from '@/components/ui';
import { mayuscula, obtenerEjercicio, type Ejercicio } from '@/lib/ejercicios';
import { colors, radius, spacing } from '@/lib/theme';

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <View style={s.dato}>
      <Texto apagado>{etiqueta}</Texto>
      <Text style={s.valor}>{valor}</Text>
    </View>
  );
}

export default function FichaEjercicio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [ejercicio, setEjercicio] = useState<Ejercicio | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    obtenerEjercicio(id)
      .then(setEjercicio)
      .catch((e) => setError(e?.message ?? String(e)));
  }, [id]);

  if (error) {
    return (
      <View style={s.centrado}>
        <Texto>No se pudo cargar el ejercicio.</Texto>
        <Texto apagado>{error}</Texto>
      </View>
    );
  }
  if (!ejercicio) {
    return (
      <View style={s.centrado}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  const pasos = ejercicio.pasos?.length ? ejercicio.pasos : ejercicio.instrucciones ? [ejercicio.instrucciones] : [];

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      {/* Los GIFs tienen fondo blanco, así que el marco también. */}
      <View style={s.marco}>
        <Image
          source={ejercicio.gif_url}
          placeholder={ejercicio.imagen_url}
          placeholderContentFit="contain"
          style={s.gif}
          contentFit="contain"
          cachePolicy="memory-disk"
        />
      </View>

      <Titulo>{mayuscula(ejercicio.nombre)}</Titulo>

      <Tarjeta>
        <Dato etiqueta="Músculo principal" valor={mayuscula(ejercicio.musculo_principal)} />
        {ejercicio.musculos_secundarios.length > 0 && (
          <Dato etiqueta="Secundarios" valor={mayuscula(ejercicio.musculos_secundarios.join(', '))} />
        )}
        {ejercicio.equipamiento && <Dato etiqueta="Equipamiento" valor={mayuscula(ejercicio.equipamiento)} />}
      </Tarjeta>

      {pasos.length > 0 && (
        <Tarjeta>
          <Text style={s.seccion}>Cómo se hace</Text>
          {pasos.map((paso, i) => (
            <View key={i} style={s.paso}>
              <Text style={s.numero}>{i + 1}</Text>
              <Text style={s.textoPaso}>{paso}</Text>
            </View>
          ))}
        </Tarjeta>
      )}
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
  centrado: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl, backgroundColor: colors.bg },
  marco: { backgroundColor: '#FFFFFF', borderRadius: radius.lg, padding: spacing.md, alignItems: 'center' },
  // Los GIFs miden 180 px: ampliarlos más se ve borroso.
  gif: { width: '100%', maxWidth: 200, aspectRatio: 1 },
  dato: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg },
  valor: { color: colors.text, fontSize: 15, fontWeight: '700', flex: 1, textAlign: 'right' },
  seccion: { color: colors.text, fontSize: 17, fontWeight: '800' },
  paso: { flexDirection: 'row', gap: spacing.md },
  numero: { color: colors.textMuted, fontSize: 15, fontWeight: '800', width: 18 },
  textoPaso: { color: colors.text, fontSize: 15, lineHeight: 22, flex: 1 },
});
