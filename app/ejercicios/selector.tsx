import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BotonCrear } from '@/components/boton-crear';
import { ListaEjercicios } from '@/components/lista-ejercicios';
import { Boton } from '@/components/ui';
import type { EjercicioResumen } from '@/lib/ejercicios';
import { accionesBorrador } from '@/lib/borrador-rutina';
import { accionesEdicion } from '@/lib/borrador-edicion';
import { useEntreno } from '@/lib/entreno';
import { colors, spacing } from '@/lib/theme';

// Con "destino": rutina o edicion, los ejercicios van al borrador de esa pantalla en lugar de al entreno en curso.
// Sin "sustituir": marcar varios y añadirlos al entreno.
// Con "sustituir" (la clave del ejercicio a cambiar): elegir uno solo y sustituirlo al momento.
export default function SelectorEjercicios() {
  const { sustituir, destino } = useLocalSearchParams<{ sustituir?: string; destino?: string }>();
  const entreno = useEntreno();
  const { anadirEjercicios, sustituirEjercicio } =
    destino === 'rutina' ? accionesBorrador : destino === 'edicion' ? accionesEdicion : entreno;
  const [elegidos, setElegidos] = useState<EjercicioResumen[]>([]);
  const margenes = useSafeAreaInsets();

  function alternar(ejercicio: EjercicioResumen) {
    if (sustituir) {
      sustituirEjercicio(sustituir, ejercicio);
      router.back();
      return;
    }
    setElegidos((actuales) =>
      actuales.some((e) => e.id === ejercicio.id)
        ? actuales.filter((e) => e.id !== ejercicio.id)
        : [...actuales, ejercicio]
    );
  }

  return (
    <View style={s.pantalla}>
      <Stack.Screen options={{ title: sustituir ? 'Sustituir ejercicio' : 'Añadir ejercicios', headerRight: () => <BotonCrear /> }} />
      <ListaEjercicios onPulsar={alternar} seleccionados={sustituir ? undefined : elegidos.map((e) => e.id)} />
      {!sustituir && elegidos.length > 0 && (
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
