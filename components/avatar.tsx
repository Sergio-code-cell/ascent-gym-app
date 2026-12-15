import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '@/lib/theme';

// Foto de perfil, o la inicial del nombre si no hay foto.
export function Avatar({ nombre, url, tamano = 72 }: { nombre: string; url?: string | null; tamano?: number }) {
  const caja = { width: tamano, height: tamano, borderRadius: radius.pill };
  return (
    <View style={[s.avatar, caja]}>
      {url ? (
        <Image source={{ uri: url }} style={caja} contentFit="cover" accessibilityLabel={`Foto de ${nombre}`} />
      ) : (
        <Text style={[s.inicial, { fontSize: tamano * 0.42 }]}>{nombre.charAt(0).toUpperCase()}</Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  avatar: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 2,
    borderColor: colors.silverDark,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  inicial: { color: colors.text, fontWeight: '800' },
});
