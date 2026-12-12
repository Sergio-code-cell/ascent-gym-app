import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BotonCrear } from '@/components/boton-crear';
import { ListaEjercicios } from '@/components/lista-ejercicios';
import { Boton } from '@/components/ui';
import type { EjercicioResumen } from '@/lib/ejercicios';
import { useEntreno } from '@/lib/entreno';
import { colors, spacing } from '@/lib/theme';

// Marcar varios ejercicios y añadirlos al entreno en el orden en que se han tocado.
export default function SelectorEjercicios() {
  const { anadirEjercicios } = useEntreno();
  const [elegidos, setElegidos] = useState<EjercicioResumen[]>([]);
  const margenes = useSafeAreaInsets();

  function alternar(ejercicio: EjercicioResumen) {
    setElegidos((actuales) =>
      actuales.some((e) => e.id === ejercicio.id)
        ? actuales.filter((e) => e.id !== ejercicio.id)
        : [...actuales, ejercicio]
    );
  }

  return (
    <View style={s.pantalla}>
      <Stack.Screen options={{ headerRight: () => <BotonCrear /> }} />
      <ListaEjercicios onPulsar={alternar} seleccionados={elegidos.map((e) => e.id)} />
      {elegidos.length > 0 && (
        <View style={[s.pie, { paddingBottom: margenes.bottom + spacing.sm }]}>
          <Boton
            titulo={elegidos.length === 1 ? 'Añadir 1 ejercicio' : `Añadir ${elegidos.length} ejercicios`}
            onPress={() => {
              anadirEjercicios(elegidos);
              router.back();
            }}
          />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: colors.bg },
  pie: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
});
