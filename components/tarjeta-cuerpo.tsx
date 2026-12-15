import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cambioTexto, campoDe, fechaCorta, valorTexto } from '@/lib/cuerpo';
import { cargarUltimosPesos } from '@/lib/cuerpo-db';
import { colors, radius, spacing } from '@/lib/theme';

type Pesos = { fecha: string; peso: number }[];

// En el perfil: el último peso y cuánto ha cambiado. Al tocarla se abre la pantalla Cuerpo.
export function TarjetaCuerpo() {
  const router = useRouter();
  const [pesos, setPesos] = useState<Pesos | null>(null);
  const [fallo, setFallo] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let vigente = true;
      cargarUltimosPesos()
        .then((lista) => {
          if (!vigente) return;
          setPesos(lista);
          setFallo(false);
        })
        .catch(() => vigente && setFallo(true));
      return () => {
        vigente = false;
      };
    }, [])
  );

  const campo = campoDe('peso_kg');
  const [ultimo, anterior] = pesos ?? [];

  // Sin peso que enseñar (cargando, fallo o aún sin registros) sale el título en vez de la cifra grande.
  let principal = 'Peso y medidas';
  let detalle = 'Cargando…';
  if (fallo) {
    detalle = 'No se pudo cargar tu peso. Toca para abrir Cuerpo.';
  } else if (pesos && !ultimo) {
    detalle = 'Registra tu peso y tus medidas para ver cómo cambian.';
  } else if (ultimo) {
    principal = valorTexto(ultimo.peso, campo);
    detalle = anterior
      ? `${cambioTexto(ultimo.peso - anterior.peso, campo)} desde el ${fechaCorta(anterior.fecha)}`
      : `Registrado el ${fechaCorta(ultimo.fecha)}`;
  }

  return (
    <Pressable onPress={() => router.push('/cuerpo')} accessibilityRole="button" accessibilityLabel="Abrir peso y medidas" style={s.tarjeta}>
      <Ionicons name="scale-outline" size={26} color={colors.accent} />
      <View style={{ flex: 1 }}>
        {ultimo && <Text style={s.etiqueta}>Peso corporal</Text>}
        <Text style={ultimo ? s.valor : s.titulo}>{principal}</Text>
        <Text style={s.detalle}>{detalle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  tarjeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  etiqueta: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  valor: { color: colors.text, fontSize: 26, fontWeight: '800' },
  titulo: { color: colors.text, fontSize: 17, fontWeight: '800' },
  detalle: { color: colors.textMuted, fontSize: 13, marginTop: 2 },
});
