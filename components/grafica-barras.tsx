import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { alturaRelativa, escalaBonita } from '@/lib/graficas';
import { colors, radius, spacing } from '@/lib/theme';

export type BarraDato = {
  etiqueta: string; // la letra o número bajo la barra
  titulo: string; // el nombre completo, al tocar la barra
  valor: number; // en la unidad de la gráfica
  texto: string; // el valor ya escrito, al tocar la barra
};

const ANCHO_EJE = 44;

// Números cortos para los ejes: 2.500 → "2,5k".
export const compacto = (n: number) =>
  Math.abs(n) >= 1000
    ? `${(n / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}k`
    : (+n.toFixed(1)).toLocaleString('es-ES');

// Gráfica de barras. Al tocar una barra se ve su valor. "resaltar" es la barra del periodo actual.
export function GraficaBarras({
  datos,
  descripcion,
  resaltar,
  alto = 150,
}: {
  datos: BarraDato[];
  descripcion: string;
  resaltar?: number;
  alto?: number;
}) {
  const [elegida, setElegida] = useState<number | null>(null);
  const maximo = Math.max(0, ...datos.map((d) => d.valor));
  const escala = escalaBonita(0, maximo);
  const seleccion = elegida !== null ? datos[elegida] : null;

  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={s.leyenda} numberOfLines={1}>
        {seleccion ? `${seleccion.titulo} · ${seleccion.texto}` : `${descripcion} · toca una barra`}
      </Text>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ width: ANCHO_EJE, height: alto }}>
          {escala.marcas.map((marca) => (
            <Text
              key={marca}
              style={[s.marca, { bottom: alturaRelativa(marca, escala.max) * alto - 7 }]}
              numberOfLines={1}
            >
              {compacto(marca)}
            </Text>
          ))}
        </View>
        <View style={{ flex: 1, height: alto }}>
          {escala.marcas.map((marca) => (
            <View key={marca} style={[s.linea, { bottom: alturaRelativa(marca, escala.max) * alto }]} />
          ))}
          <View style={s.barras}>
            {datos.map((d, i) => {
              const h = alturaRelativa(d.valor, escala.max) * alto;
              return (
                <Pressable
                  key={i}
                  onPress={() => setElegida(elegida === i ? null : i)}
                  accessibilityLabel={`${d.titulo}: ${d.texto}`}
                  style={s.columna}
                >
                  <View
                    style={[
                      s.barra,
                      { height: d.valor > 0 ? Math.max(3, h) : 0 },
                      i === resaltar && { backgroundColor: colors.silver },
                      i === elegida && { backgroundColor: colors.accent },
                    ]}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginLeft: ANCHO_EJE }}>
        {datos.map((d, i) => (
          <Text key={i} style={s.etiqueta} numberOfLines={1}>
            {d.etiqueta}
          </Text>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  leyenda: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  marca: { position: 'absolute', right: spacing.sm, color: colors.textMuted, fontSize: 11, fontVariant: ['tabular-nums'] },
  linea: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  barras: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'flex-end' },
  columna: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  barra: { width: '70%', maxWidth: 28, minWidth: 2, backgroundColor: colors.silverDark, borderTopLeftRadius: radius.sm / 2, borderTopRightRadius: radius.sm / 2 },
  etiqueta: { flex: 1, textAlign: 'center', color: colors.textMuted, fontSize: 11, fontWeight: '600', overflow: 'visible' },
});
