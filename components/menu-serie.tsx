import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Segmentos } from '@/components/segmentos';
import type { Serie } from '@/lib/entreno';
import { colors, radius, spacing } from '@/lib/theme';
import { TIPOS_SERIE, type Lado } from '@/lib/tipos-serie';

const LADOS: { valor: Lado | 'no'; texto: string }[] = [
  { valor: 'no', texto: 'No' },
  { valor: 'izquierda', texto: 'Izquierda' },
  { valor: 'derecha', texto: 'Derecha' },
];

// El menú que sale al tocar el número de una serie: su tipo, si es unilateral (y de qué lado) y borrarla.
export function MenuSerie({
  serie,
  numero,
  onCambio,
  onBorrar,
  onCerrar,
}: {
  serie: Serie;
  numero: number;
  onCambio: (cambios: Partial<Serie>) => void;
  onBorrar: () => void;
  onCerrar: () => void;
}) {
  const margenes = useSafeAreaInsets();

  function elegir(cambios: Partial<Serie>) {
    onCambio(cambios);
    onCerrar();
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <Pressable style={s.fondo} onPress={onCerrar} accessibilityLabel="Cerrar el menú" />
      <ScrollView style={s.hoja} contentContainerStyle={{ paddingBottom: margenes.bottom + spacing.md }}>
        <Text style={s.titulo}>Serie {numero}</Text>

        {TIPOS_SERIE.map((t) => {
          const activo = serie.tipo === t.valor;
          return (
            <Pressable
              key={t.valor}
              onPress={() => elegir({ tipo: t.valor })}
              accessibilityRole="button"
              accessibilityState={{ selected: activo }}
              style={({ pressed }) => [s.opcion, pressed && { opacity: 0.6 }]}
            >
              <Text style={[s.letra, { color: t.color }]}>{t.letra ?? numero}</Text>
              <Text style={s.opcionTexto}>{t.nombre}</Text>
              {activo && <Ionicons name="checkmark" size={20} color={colors.accent} />}
            </Pressable>
          );
        })}

        <View style={s.unilateral}>
          <View style={s.unilateralTitulo}>
            <Text style={[s.letra, { color: colors.accent }]}>U</Text>
            <Text style={s.opcionTexto}>Unilateral</Text>
          </View>
          <Segmentos
            opciones={LADOS}
            valor={serie.lado ?? 'no'}
            onCambio={(v) => elegir({ lado: v === 'no' ? null : v })}
          />
        </View>

        <Pressable
          onPress={() => {
            onCerrar();
            onBorrar();
          }}
          accessibilityRole="button"
          style={({ pressed }) => [s.opcion, pressed && { opacity: 0.6 }]}
        >
          <View style={s.icono}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </View>
          <Text style={[s.opcionTexto, { color: colors.danger }]}>Borrar serie</Text>
        </Pressable>
      </ScrollView>
    </Modal>
  );
}

const s = StyleSheet.create({
  fondo: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  hoja: {
    position: 'absolute',
    bottom: 0,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 640,
    maxHeight: '85%',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.lg,
  },
  titulo: { color: colors.text, fontSize: 18, fontWeight: '800', paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  letra: { width: 24, textAlign: 'center', fontSize: 16, fontWeight: '800' },
  icono: { width: 24, alignItems: 'center' },
  opcionTexto: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  unilateral: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  unilateralTitulo: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
