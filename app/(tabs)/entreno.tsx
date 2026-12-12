import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { Boton, Tarjeta, Texto, Titulo } from '@/components/ui';
import { useEntreno } from '@/lib/entreno';
import { colors, spacing } from '@/lib/theme';

// Entrenamiento: empezar un entreno vacío o desde una rutina.
// La pantalla del entreno en curso está en app/entreno-activo.tsx.
export default function Entreno() {
  const { entreno, cargado, empezar } = useEntreno();

  function abrir() {
    if (!cargado) return;
    empezar(); // si ya hay uno en curso, no hace nada
    router.push('/entreno-activo');
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Titulo>Empezar</Titulo>
      <Boton titulo={entreno ? 'Continuar entreno' : 'Entreno vacío'} onPress={abrir} />
      <Boton titulo="Ver ejercicios" variante="secundario" onPress={() => router.push('/ejercicios')} />
      <Tarjeta>
        <Texto>Rutinas</Texto>
        <Texto apagado>Crea tu primera rutina para empezar desde ella.</Texto>
        <Boton titulo="Nueva rutina" variante="secundario" onPress={() => {}} />
      </Tarjeta>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
