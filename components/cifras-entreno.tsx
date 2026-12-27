import { StyleSheet, Text, View } from 'react-native';
import { cifras, type EntrenoGuardado } from '@/lib/historial';
import { colors } from '@/lib/theme';

export function CifrasEntreno({ entreno }: { entreno: EntrenoGuardado }) {
  const { duracion, volumen, series } = cifras(entreno);
  return (
    <View style={s.fila}>
      {[
        ['Duración', duracion],
        ['Volumen', volumen],
        ['Series', series],
      ].map(([etiqueta, valor]) => (
        <View key={etiqueta} style={{ flex: 1 }}>
          <Text style={s.etiqueta}>{etiqueta}</Text>
          <Text style={s.valor}>{valor}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  fila: { flexDirection: 'row' },
  etiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  valor: { color: colors.text, fontSize: 16, fontWeight: '800' },
});
