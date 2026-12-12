import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { Boton, Tarjeta, Texto, Titulo } from '@/components/ui';
import { colors, spacing } from '@/lib/theme';

// Entrenamiento: empezar un entreno vacío o desde una rutina.
// La pantalla de entreno activo (series, temporizador, PR/REC) se programa en el paso 3.
export default function Entreno() {
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Titulo>Empezar</Titulo>
      <Boton titulo="Entreno vacío" onPress={() => {}} />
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
