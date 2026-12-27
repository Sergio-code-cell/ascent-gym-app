import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '@/lib/theme';

// Insignia de récord: PR = récord de peso, REC = récord de tonelaje (peso × reps en una serie).
export function Medalla({ tipo }: { tipo: 'pr' | 'rec' }) {
  const color = tipo === 'pr' ? colors.pr : colors.rec;
  return (
    <View style={[s.insignia, { borderColor: color }]}>
      <Text style={[s.texto, { color }]}>{tipo === 'pr' ? 'PR' : 'REC'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  insignia: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  texto: { fontSize: 11, fontWeight: '800' },
});
