import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { ListaRutinas } from '@/components/lista-rutinas';
import { Boton, Titulo } from '@/components/ui';
import { useEntreno } from '@/lib/entreno';
import { colors, spacing } from '@/lib/theme';

// Entrenamiento: empezar un entreno vacío o desde una rutina, y gestionar tus rutinas y carpetas.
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
      <Titulo>Rutinas</Titulo>
      <ListaRutinas modo="gestion" />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
});
