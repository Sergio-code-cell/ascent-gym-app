import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useDeferredValue, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { DibujoEquipo } from '@/components/dibujo-equipo';
import { DibujoMusculo } from '@/components/dibujo-musculo';
import { Filtro } from '@/components/filtro';
import { Boton, Texto } from '@/components/ui';
import { mayuscula, normalizar, useCatalogo, type EjercicioResumen } from '@/lib/ejercicios';
import { opcionesEnOrden, ORDEN_EQUIPOS, ORDEN_MUSCULOS } from '@/lib/orden-catalogo';
import { colors, radius, spacing } from '@/lib/theme';

// Cuántos ejercicios hay de cada valor.
function contar(valores: (string | null)[]) {
  const cuentas = new Map<string, number>();
  for (const v of valores) if (v) cuentas.set(v, (cuentas.get(v) ?? 0) + 1);
  return cuentas;
}

type Props = {
  onPulsar: (ejercicio: EjercicioResumen) => void;
  seleccionados?: string[]; // si se pasa, la lista permite marcar varios
};

function Fila({ ejercicio, onPulsar, seleccionados }: Props & { ejercicio: EjercicioResumen }) {
  const marcado = seleccionados?.includes(ejercicio.id);
  return (
    <Pressable
      onPress={() => onPulsar(ejercicio)}
      style={({ pressed }) => [s.fila, pressed && { opacity: 0.6 }]}
    >
      <Image source={ejercicio.imagen_url} style={s.miniatura} contentFit="cover" cachePolicy="memory-disk" />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.nombre} numberOfLines={2}>
          {mayuscula(ejercicio.nombre)}
        </Text>
        <Texto apagado>
          {mayuscula(ejercicio.musculo_principal)}
          {ejercicio.equipamiento ? ` · ${ejercicio.equipamiento}` : ''}
          {ejercicio.owner_id ? ' · tuyo' : ''}
        </Texto>
      </View>
      {seleccionados ? (
        <Ionicons
          name={marcado ? 'checkmark-circle' : 'ellipse-outline'}
          size={24}
          color={marcado ? colors.accent : colors.textMuted}
        />
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      )}
    </Pressable>
  );
}

export function ListaEjercicios({ onPulsar, seleccionados }: Props) {
  const { lista, cargando, error, reintentar } = useCatalogo();
  const [texto, setTexto] = useState('');
  const [musculo, setMusculo] = useState<string | null>(null);
  const [equipo, setEquipo] = useState<string | null>(null);
  const textoDiferido = useDeferredValue(texto);

  const musculos = useMemo(() => opcionesEnOrden(lista.map((e) => e.musculo_principal), ORDEN_MUSCULOS), [lista]);
  const equipos = useMemo(() => opcionesEnOrden(lista.map((e) => e.equipamiento), ORDEN_EQUIPOS), [lista]);
  // Los números de cada filtro tienen en cuenta lo elegido en el otro: con "polea", cuántos hay de pecho en polea.
  const porMusculo = useMemo(
    () => contar(lista.filter((e) => !equipo || e.equipamiento === equipo).map((e) => e.musculo_principal)),
    [lista, equipo]
  );
  const porEquipo = useMemo(
    () => contar(lista.filter((e) => !musculo || e.musculo_principal === musculo).map((e) => e.equipamiento)),
    [lista, musculo]
  );

  const filtrados = useMemo(() => {
    // Cada palabra debe aparecer, en cualquier orden.
    const palabras = normalizar(textoDiferido).split(/\s+/).filter(Boolean);
    return lista.filter(
      (e) =>
        (!musculo || e.musculo_principal === musculo) &&
        (!equipo || e.equipamiento === equipo) &&
        palabras.every((p) => e.busqueda.includes(p))
    );
  }, [lista, textoDiferido, musculo, equipo]);

  return (
    <View style={s.pantalla}>
      <View style={s.controles}>
        <View style={s.buscador}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={texto}
            onChangeText={setTexto}
            placeholder="Buscar ejercicio"
            placeholderTextColor={colors.textMuted}
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            style={s.entrada}
          />
        </View>
        <View style={s.filtros}>
          <Filtro
            titulo="Músculo"
            opciones={musculos}
            valor={musculo}
            onCambio={setMusculo}
            dibujo={(m, alto) => <DibujoMusculo musculo={m} alto={alto} />}
            cuentas={porMusculo}
          />
          <Filtro
            titulo="Equipamiento"
            opciones={equipos}
            valor={equipo}
            onCambio={setEquipo}
            dibujo={(e, alto) => <DibujoEquipo equipo={e} alto={alto} />}
            cuentas={porEquipo}
          />
        </View>
      </View>

      {cargando ? (
        <ActivityIndicator color={colors.text} style={{ marginTop: spacing.xxl }} />
      ) : error ? (
        <View style={s.mensaje}>
          <Texto>No se pudo cargar el catálogo.</Texto>
          <Texto apagado>{error}</Texto>
          <Boton titulo="Reintentar" variante="secundario" onPress={reintentar} />
        </View>
      ) : (
        <FlatList
          data={filtrados}
          keyExtractor={(e) => e.id}
          extraData={seleccionados}
          renderItem={({ item }) => <Fila ejercicio={item} onPulsar={onPulsar} seleccionados={seleccionados} />}
          contentContainerStyle={s.lista}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          initialNumToRender={12}
          windowSize={7}
          ListHeaderComponent={<Texto apagado>{filtrados.length} ejercicios</Texto>}
          ListEmptyComponent={
            <View style={s.mensaje}>
              <Texto apagado>Ningún ejercicio coincide con la búsqueda.</Texto>
            </View>
          }
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg, width: '100%', maxWidth: 640, alignSelf: 'center' },
  controles: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, gap: spacing.sm },
  buscador: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  entrada: { flex: 1, color: colors.text, fontSize: 16, height: '100%' },
  filtros: { flexDirection: 'row', gap: spacing.sm },
  lista: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  miniatura: { width: 56, height: 56, borderRadius: radius.sm, backgroundColor: '#FFFFFF' },
  nombre: { color: colors.text, fontSize: 16, fontWeight: '700' },
  mensaje: { padding: spacing.xl, gap: spacing.md },
});
