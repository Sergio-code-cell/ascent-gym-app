import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { colors, margenCabecera } from '@/lib/theme';

// El "+" de la cabecera para crear un ejercicio propio.
export function BotonCrear() {
  return (
    <Pressable
      onPress={() => router.push('/ejercicios/formulario')}
      hitSlop={12}
      accessibilityLabel="Crear ejercicio"
      style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', marginRight: margenCabecera }}
    >
      <Ionicons name="add" size={26} color={colors.text} />
    </Pressable>
  );
}
