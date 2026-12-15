import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/lib/theme';

// Un aviso de progresión: amarillo si te has estancado, verde si toca subir peso.
export function AvisoProgresion({ tipo, titulo, children }: { tipo: 'estancamiento' | 'subida'; titulo: string; children: ReactNode }) {
  const color = tipo === 'subida' ? colors.rec : colors.pr;
  return (
    <View style={[s.aviso, { borderColor: color }]}>
      <Ionicons name={tipo === 'subida' ? 'arrow-up-circle' : 'alert-circle'} size={24} color={color} />
      <View style={s.texto}>
        <Text style={[s.titulo, { color }]}>{titulo}</Text>
        {children}
      </View>
    </View>
  );
}

export const textoAviso = StyleSheet.create({
  normal: { color: colors.text, fontSize: 14, lineHeight: 20 },
  apagado: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
});

const s = StyleSheet.create({
  aviso: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  texto: { flex: 1, gap: spacing.xs },
  titulo: { fontSize: 15, fontWeight: '800' },
});
