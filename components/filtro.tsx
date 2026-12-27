import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mayuscula } from '@/lib/ejercicios';
import { colors, radius, spacing } from '@/lib/theme';

const ALTO_DIBUJO = 76;
const ANCHO_MAXIMO = 640;

// Botón de filtro que abre una lista desde abajo. valor = null significa "todos".
// Con "dibujo" las opciones salen en una cuadrícula, cada una con su dibujo.
export function Filtro({
  titulo,
  opciones,
  valor,
  onCambio,
  textoNinguno = 'Todos',
  neutro = false,
  tituloLista = titulo,
  dibujo,
  cuentas,
}: {
  titulo: string;
  opciones: string[];
  valor: string | null;
  onCambio: (valor: string | null) => void;
  textoNinguno?: string | null; // null quita la opción vacía
  neutro?: boolean; // true: el botón no se pone plateado cuando hay algo elegido (para desplegables que siempre tienen valor)
  tituloLista?: string; // el título de la lista, si no es el mismo texto que el del botón
  dibujo?: (opcion: string, alto: number) => ReactNode;
  cuentas?: ReadonlyMap<string, number>; // cuántos ejercicios hay de cada opción (solo con dibujo)
}) {
  const [abierto, setAbierto] = useState(false);
  const resaltado = valor !== null && !neutro;
  const margenes = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const columnas = Math.min(5, Math.max(3, Math.floor(width / 130)));
  const anchoFicha = Math.floor((Math.min(width, ANCHO_MAXIMO) - 2 * spacing.md - (columnas - 1) * spacing.sm) / columnas);
  // Con algo elegido, el botón lleva una × para quitarlo sin abrir la lista.
  const quitable = !!dibujo && valor !== null && textoNinguno !== null;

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
        {quitable ? (
          <Pressable onPress={() => onCambio(null)} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Quitar ${valor}`}>
            <Ionicons name="close-circle" size={18} color={colors.bg} />
          </Pressable>
        ) : (
          <Ionicons name="chevron-down" size={16} color={resaltado ? colors.bg : colors.textMuted} />
        )}
      </Pressable>

      <Modal visible={abierto} transparent animationType="slide" onRequestClose={() => setAbierto(false)}>
        <Pressable style={s.fondo} onPress={() => setAbierto(false)} />
        {dibujo ? (
          <View style={[s.hoja, s.hojaDibujos]}>
            <View style={s.cabecera}>
              <Text style={s.tituloDibujos}>{tituloLista}</Text>
              {textoNinguno !== null && (
                <Pressable
                  onPress={() => elegir(null)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: valor === null }}
                  style={[s.ninguno, valor === null && s.botonActivo]}
                >
                  <Text style={[s.botonTexto, valor === null && { color: colors.bg }]}>{textoNinguno}</Text>
                </Pressable>
              )}
            </View>
            <FlatList
              key={columnas}
              data={opciones}
              numColumns={columnas}
              initialNumToRender={opciones.length}
              keyExtractor={(o) => o}
              columnWrapperStyle={s.filaDibujos}
              contentContainerStyle={[s.cuadricula, { paddingBottom: margenes.bottom + spacing.lg }]}
              renderItem={({ item }) => {
                const activo = item === valor;
                const cuantos = cuentas ? cuentas.get(item) ?? 0 : null;
                return (
                  <Pressable
                    onPress={() => elegir(item)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activo }}
                    accessibilityLabel={cuantos === null ? mayuscula(item) : `${mayuscula(item)}, ${cuantos} ejercicios`}
                    style={({ pressed }) => [
                      s.ficha,
                      { width: anchoFicha },
                      activo && s.fichaActiva,
                      cuantos === 0 && !activo && s.fichaVacia,
                      pressed && { opacity: 0.6 },
                    ]}
                  >
                    {dibujo(item, ALTO_DIBUJO)}
                    <Text style={s.fichaTexto} numberOfLines={2}>
                      {mayuscula(item)}
                    </Text>
                    {cuantos !== null && <Text style={s.cuenta}>{cuantos}</Text>}
                  </Pressable>
                );
              }}
            />
          </View>
        ) : (
          <View style={[s.hoja, { paddingBottom: margenes.bottom + spacing.sm }]}>
            <Text style={s.titulo}>{tituloLista}</Text>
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
        )}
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
  hojaDibujos: { maxHeight: '85%', width: '100%', maxWidth: ANCHO_MAXIMO, alignSelf: 'center' },
  cabecera: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  tituloDibujos: { color: colors.text, fontSize: 18, fontWeight: '800' },
  ninguno: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
  },
  cuadricula: { paddingHorizontal: spacing.md, gap: spacing.sm },
  filaDibujos: { gap: spacing.sm },
  ficha: {
    alignItems: 'center',
    gap: 2,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.surfaceAlt,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  fichaActiva: { borderColor: colors.accent },
  fichaVacia: { opacity: 0.35 },
  fichaTexto: { marginTop: spacing.xs, color: colors.text, fontSize: 13, fontWeight: '700', textAlign: 'center' },
  cuenta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
});
