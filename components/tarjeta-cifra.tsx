import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import type { Diferencia } from '@/lib/estadisticas';
import { colors, radius, spacing } from '@/lib/theme';

// Una cifra grande con lo que ha cambiado respecto al periodo anterior.
// Flecha verde hacia arriba si sube y gris hacia abajo si baja (bajar no es "malo": a veces descansas).
export function TarjetaCifra({ etiqueta, valor, cambio }: { etiqueta: string; valor: string; cambio: Diferencia | null }) {
  return (
    <View style={s.tarjeta}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <Text style={s.valor} numberOfLines={1} adjustsFontSizeToFit>
        {valor}
      </Text>
      <View style={s.cambio}>
        {cambio && cambio.sube !== null && (
          <>
            <Ionicons name={cambio.sube ? 'arrow-up' : 'arrow-down'} size={14} color={cambio.sube ? colors.rec : colors.textMuted} />
            <Text style={[s.cambioTexto, { color: cambio.sube ? colors.rec : colors.textMuted }]} numberOfLines={1}>
              {cambio.texto}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  tarjeta: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 2,
  },
  etiqueta: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  valor: { color: colors.text, fontSize: 24, fontWeight: '800' },
  cambio: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 18 },
  cambioTexto: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
});
