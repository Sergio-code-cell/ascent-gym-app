import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/avatar';
import { nombreDe, type PerfilBasico } from '@/lib/amigos-util';
import { colors, radius, spacing } from '@/lib/theme';

// Una persona en una lista: foto, nombre, @usuario y, a la derecha, lo que se quiera (botones, estado...).
// Al tocarla se abre su perfil.
export function FilaPersona({
  perfil,
  onPress,
  derecha,
}: {
  perfil: PerfilBasico;
  onPress: () => void;
  derecha?: ReactNode;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`Perfil de ${nombreDe(perfil)}`} style={s.fila}>
      <Avatar nombre={nombreDe(perfil)} url={perfil.avatar_url} tamano={44} />
      <View style={{ flex: 1 }}>
        <Text style={s.nombre} numberOfLines={1}>
          {nombreDe(perfil)}
        </Text>
        <Text style={s.usuario} numberOfLines={1}>
          @{perfil.username}
        </Text>
      </View>
      {derecha ?? <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
    </Pressable>
  );
}

// Botoncito para las acciones de una fila ("Añadir", "Aceptar"...).
export function BotonFila({
  texto,
  onPress,
  principal = false,
  deshabilitado = false,
}: {
  texto: string;
  onPress: () => void;
  principal?: boolean;
  deshabilitado?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={deshabilitado}
      accessibilityRole="button"
      style={({ pressed }) => [s.boton, principal && s.botonPrincipal, (pressed || deshabilitado) && { opacity: 0.6 }]}
    >
      <Text style={[s.botonTexto, principal && { color: colors.bg }]}>{texto}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  nombre: { color: colors.text, fontSize: 16, fontWeight: '700' },
  usuario: { color: colors.textMuted, fontSize: 13, marginTop: 1 },
  boton: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  botonPrincipal: { backgroundColor: colors.silver, borderColor: colors.silver },
  botonTexto: { color: colors.text, fontSize: 14, fontWeight: '800' },
});
