import { Ionicons } from '@expo/vector-icons';
import { useNetworkState } from 'expo-network';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEntreno } from '@/lib/entreno';
import { colors, spacing } from '@/lib/theme';

// Franja fija arriba cuando el móvil no tiene conexión. Si hay un entreno en curso, avisa de que no se pierde.
export function AvisoSinConexion() {
  const red = useNetworkState();
  const { entreno } = useEntreno();
  const insets = useSafeAreaInsets();

  // "undefined" mientras todavía no se sabe: en ese caso no se enseña nada.
  const sinConexion = red.isConnected === false || red.isInternetReachable === false;
  if (!sinConexion) return null;

  return (
    <View style={[s.franja, { paddingTop: insets.top + spacing.xs }]} accessibilityRole="alert">
      <Ionicons name="cloud-offline-outline" size={16} color={colors.bg} />
      <Text style={s.texto} numberOfLines={2}>
        {entreno
          ? 'Sin conexión. Tu entreno se guarda en el móvil; podrás terminarlo cuando vuelva internet.'
          : 'Sin conexión. Algunas cosas no cargarán hasta que vuelva internet.'}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  franja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.pr,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xs,
  },
  texto: { flex: 1, color: colors.bg, fontSize: 12, fontWeight: '700' },
});
