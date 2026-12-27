import { StyleSheet, Text, View } from 'react-native';
import { cifras, type EntrenoGuardado } from '@/lib/historial';
import { colors } from '@/lib/theme';

export function CifrasEntreno({ entreno }: { entreno: EntrenoGuardado }) {
  const { duracion, volumen, tonelaje, series } = cifras(entreno);
  return (
    <View style={s.fila}>
      {[
        { etiqueta: 'Duración', valor: duracion, ancho: 1.15 },
        { etiqueta: 'Volumen', valor: volumen, ancho: 1 },
        { etiqueta: 'Tonelaje', valor: tonelaje, ancho: 1.35 },
        { etiqueta: 'Series', valor: series, ancho: 0.55 },
      ].map(({ etiqueta, valor, ancho }) => (
        <View key={etiqueta} style={{ flex: ancho }}>
          <Text style={s.etiqueta}>{etiqueta}</Text>
          <Text style={s.valor} numberOfLines={1}>
            {valor}
          </Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  fila: { flexDirection: 'row', gap: 6 },
  etiqueta: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  valor: { color: colors.text, fontSize: 15, fontWeight: '800' },
});
