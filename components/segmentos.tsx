import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/lib/theme';

// Un grupo de botones del que se elige uno (por ejemplo Semana / Mes / Año).
export function Segmentos<T extends string>({
  opciones,
  valor,
  onCambio,
}: {
  opciones: { valor: T; texto: string }[];
  valor: T;
  onCambio: (valor: T) => void;
}) {
  return (
    <View style={s.grupo}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable
            key={o.valor}
            onPress={() => onCambio(o.valor)}
            accessibilityRole="button"
            accessibilityState={{ selected: activo }}
            style={[s.opcion, activo && s.opcionActiva]}
          >
            <Text style={[s.texto, activo && { color: colors.bg }]} numberOfLines={1}>
              {o.texto}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  grupo: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
    gap: 3,
  },
  opcion: { flex: 1, height: 34, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs },
  opcionActiva: { backgroundColor: colors.silver },
  texto: { color: colors.text, fontSize: 13, fontWeight: '700' },
});
