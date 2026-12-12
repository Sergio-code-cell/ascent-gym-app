import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { colors, radius, spacing } from '@/lib/theme';

export function Boton({
  titulo,
  onPress,
  variante = 'principal',
  cargando = false,
  estilo,
}: {
  titulo: string;
  onPress: () => void;
  variante?: 'principal' | 'secundario' | 'peligro';
  cargando?: boolean;
  estilo?: ViewStyle;
}) {
  const principal = variante === 'principal';
  return (
    <Pressable
      onPress={onPress}
      disabled={cargando}
      style={({ pressed }) => [
        s.boton,
        principal ? s.botonPrincipal : s.botonSecundario,
        pressed && { opacity: 0.75 },
        estilo,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={principal ? colors.bg : colors.text} />
      ) : (
        <Text
          style={[
            s.botonTexto,
            { color: principal ? colors.bg : variante === 'peligro' ? colors.danger : colors.text },
          ]}
        >
          {titulo}
        </Text>
      )}
    </Pressable>
  );
}

export function Campo(props: TextInputProps & { etiqueta: string }) {
  const { etiqueta, style, ...resto } = props;
  return (
    <View style={{ gap: spacing.xs }}>
      <Text style={s.etiqueta}>{etiqueta}</Text>
      <TextInput placeholderTextColor={colors.textMuted} style={[s.input, style]} {...resto} />
    </View>
  );
}

export function Tarjeta({ children, estilo }: { children: ReactNode; estilo?: ViewStyle }) {
  return <View style={[s.tarjeta, estilo]}>{children}</View>;
}

export function Titulo({ children }: { children: ReactNode }) {
  return <Text style={s.titulo}>{children}</Text>;
}

export function Texto({ children, apagado }: { children: ReactNode; apagado?: boolean }) {
  return <Text style={{ color: apagado ? colors.textMuted : colors.text, fontSize: 15 }}>{children}</Text>;
}

const s = StyleSheet.create({
  boton: {
    height: 50,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  botonPrincipal: { backgroundColor: colors.silver },
  botonSecundario: { backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border },
  botonTexto: { fontSize: 16, fontWeight: '700' },
  etiqueta: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  input: {
    height: 50,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.text,
    paddingHorizontal: spacing.md,
    fontSize: 16,
  },
  tarjeta: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  titulo: { color: colors.text, fontSize: 22, fontWeight: '800' },
});
