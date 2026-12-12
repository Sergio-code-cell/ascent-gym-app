import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Tarjeta, Texto } from '@/components/ui';
import { colors, spacing } from '@/lib/theme';

// Inicio: aquí irán las carpetas de rutinas desplegables y el feed de tus entrenos.
// De momento muestra los huecos vacíos; se rellenan en el siguiente paso.
export default function Inicio() {
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={s.contenido}>
      <Image source={require('@/assets/logo-horizontal.png')} style={s.logo} contentFit="contain" />

      <Text style={s.seccion}>Rutinas</Text>
      <Tarjeta estilo={s.vacio}>
        <Ionicons name="folder-open-outline" size={28} color={colors.textMuted} />
        <Texto apagado>Aún no tienes carpetas ni rutinas.</Texto>
      </Tarjeta>

      <Text style={s.seccion}>Tus entrenamientos</Text>
      <Tarjeta estilo={s.vacio}>
        <Ionicons name="trending-up-outline" size={28} color={colors.textMuted} />
        <Texto apagado>Cuando termines un entreno aparecerá aquí.</Texto>
      </Tarjeta>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  contenido: { padding: spacing.lg, gap: spacing.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  logo: { width: 180, height: 40, marginBottom: spacing.sm },
  seccion: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: spacing.sm },
  vacio: { alignItems: 'center', paddingVertical: spacing.xl },
});
