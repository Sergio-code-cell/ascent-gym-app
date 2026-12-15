import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mayuscula } from '@/lib/ejercicios';
import { colors, radius, spacing } from '@/lib/theme';

// Botón de filtro que abre una lista desde abajo. valor = null significa "todos".
export function Filtro({
  titulo,
  opciones,
  valor,
  onCambio,
  textoNinguno = 'Todos',
  neutro = false,
}: {
  titulo: string;
  opciones: string[];
  valor: string | null;
  onCambio: (valor: string | null) => void;
  textoNinguno?: string | null; // null quita la opción vacía
  neutro?: boolean; // true: el botón no se pone plateado cuando hay algo elegido (para desplegables que siempre tienen valor)
}) {
  const [abierto, setAbierto] = useState(false);
  const resaltado = valor !== null && !neutro;
  const margenes = useSafeAreaInsets();

  function elegir(nuevo: string | null) {
    onCambio(nuevo);
    setAbierto(false);
  }

  return (
    <>
      <Pressable onPress={() => setAbierto(true)} style={[s.boton, resaltado && s.botonActivo]}>
        <Text numberOfLines={1} style={[s.botonTexto, resaltado && { color: colors.bg }]}>
          {valor ? mayuscula(valor) : titulo}
        </Text>
        <Ionicons name="chevron-down" size={16} color={resaltado ? colors.bg : colors.textMuted} />
      </Pressable>

      <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
        <Pressable style={s.fondo} onPress={() => setAbierto(false)} />
        <View style={[s.hoja, { paddingBottom: margenes.bottom + spacing.sm }]}>
          <Text style={s.titulo}>{titulo}</Text>
          <FlatList
            data={textoNinguno === null ? opciones : [null, ...opciones]}
            keyExtractor={(o) => o ?? '__todos'}
            renderItem={({ item }) => (
              <Pressable onPress={() => elegir(item)} style={s.opcion}>
                <Text style={s.opcionTexto}>{item ? mayuscula(item) : textoNinguno}</Text>
                {item === valor && <Ionicons name="checkmark" size={20} color={colors.accent} />}
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  boton: {
    flexGrow: 1,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  botonActivo: { backgroundColor: colors.silver, borderColor: colors.silver },
  botonTexto: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  hoja: {
    maxHeight: '70%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.lg,
  },
  titulo: { color: colors.text, fontSize: 18, fontWeight: '800', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  opcion: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  opcionTexto: { color: colors.text, fontSize: 16 },
});
