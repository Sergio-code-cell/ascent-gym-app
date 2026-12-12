import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Filtro } from '@/components/filtro';
import { Boton, Texto } from '@/components/ui';
import { mayuscula, normalizar, useCatalogo, type EjercicioResumen } from '@/lib/ejercicios';
import { colors, radius, spacing } from '@/lib/theme';

function valoresUnicos(valores: (string | null)[]) {
  return [...new Set(valores.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b, 'es'));
}

function Fila({ ejercicio }: { ejercicio: EjercicioResumen }) {
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/ejercicios/[id]', params: { id: ejercicio.id } })}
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
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

export default function Ejercicios() {
  const { lista, cargando, error, reintentar } = useCatalogo();
  const [texto, setTexto] = useState('');
  const [musculo, setMusculo] = useState<string | null>(null);
  const [equipo, setEquipo] = useState<string | null>(null);
  const textoDiferido = useDeferredValue(texto);

  const musculos = useMemo(() => valoresUnicos(lista.map((e) => e.musculo_principal)), [lista]);
  const equipos = useMemo(() => valoresUnicos(lista.map((e) => e.equipamiento)), [lista]);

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
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/ejercicios/formulario')}
              hitSlop={12}
              accessibilityLabel="Crear ejercicio"
              style={s.crear}
            >
              <Ionicons name="add" size={26} color={colors.text} />
            </Pressable>
          ),
        }}
      />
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
          <Filtro titulo="Músculo" opciones={musculos} valor={musculo} onCambio={setMusculo} />
          <Filtro titulo="Equipamiento" opciones={equipos} valor={equipo} onCambio={setEquipo} />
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
          renderItem={({ item }) => <Fila ejercicio={item} />}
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
  crear: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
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
