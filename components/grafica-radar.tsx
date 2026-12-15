import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Polygon, Text as TextoSvg, Circle } from 'react-native-svg';
import { escalaBonita } from '@/lib/graficas';
import { colors, spacing } from '@/lib/theme';

const ESPACIO_ETIQUETA = 70; // sitio a cada lado para el nombre de los vértices laterales
const ESPACIO_VERTICAL = 26;
const RADIO_MAXIMO = 125;

// Gráfica de radar de seis ejes. El primer eje queda arriba a la izquierda y se sigue el sentido del reloj.
// "actual" se dibuja relleno y "anterior" solo con el contorno, a la misma escala para poder compararlos.
export function GraficaRadar({
  ejes,
  actual,
  anterior,
}: {
  ejes: string[]; // 6 nombres
  actual: number[];
  anterior: number[] | null;
}) {
  const [ancho, setAncho] = useState(0);
  const n = ejes.length;

  const maximo = Math.max(1, ...actual, ...(anterior ?? []));
  const escala = escalaBonita(0, maximo, 3);
  const radio = Math.max(40, Math.min(RADIO_MAXIMO, (ancho - 2 * ESPACIO_ETIQUETA) / 2));
  const cx = ancho / 2;
  const alto = 2 * radio * Math.sin(Math.PI / 3) + 2 * ESPACIO_VERTICAL;
  const cy = alto / 2;

  // Ángulo de cada eje: de -120° (arriba a la izquierda) de 60° en 60°.
  const angulo = (i: number) => ((-120 + (360 / n) * i) * Math.PI) / 180;
  const punto = (i: number, fraccion: number) => ({ x: cx + Math.cos(angulo(i)) * radio * fraccion, y: cy + Math.sin(angulo(i)) * radio * fraccion });
  const poligono = (fracciones: number[]) => fracciones.map((f, i) => punto(i, f)).map((p) => `${p.x},${p.y}`).join(' ');
  const fraccion = (v: number) => Math.max(0, Math.min(1, v / (escala.max || 1)));

  return (
    <View style={{ gap: spacing.md }}>
      <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ height: alto }}>
        {ancho > 0 && (
          <Svg width={ancho} height={alto}>
            {/* anillos */}
            {escala.marcas
              .filter((m) => m > 0)
              .map((m) => (
                <Polygon key={m} points={poligono(ejes.map(() => fraccion(m)))} fill="none" stroke={colors.border} strokeWidth={1} />
              ))}
            {/* ejes */}
            {ejes.map((_, i) => {
              const fin = punto(i, 1);
              return <Line key={i} x1={cx} y1={cy} x2={fin.x} y2={fin.y} stroke={colors.border} strokeWidth={1} />;
            })}

            {anterior && (
              <Polygon
                points={poligono(anterior.map(fraccion))}
                fill={colors.textMuted}
                fillOpacity={0.12}
                stroke={colors.textMuted}
                strokeWidth={2}
                strokeLinejoin="round"
              />
            )}
            <Polygon
              points={poligono(actual.map(fraccion))}
              fill={colors.accent}
              fillOpacity={0.35}
              stroke={colors.accent}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
            {actual.map((v, i) => {
              const p = punto(i, fraccion(v));
              return <Circle key={i} cx={p.x} cy={p.y} r={3.5} fill={colors.accent} />;
            })}

            {/* nombres */}
            {ejes.map((nombre, i) => {
              const p = punto(i, 1);
              const coseno = Math.cos(angulo(i));
              const seno = Math.sin(angulo(i));
              const lado = coseno < -0.1 ? 'end' : coseno > 0.1 ? 'start' : 'middle';
              return (
                <G key={nombre}>
                  <TextoSvg
                    x={p.x + coseno * 10}
                    y={p.y + seno * 12 + 4}
                    fill={colors.text}
                    fontSize={13}
                    fontWeight="700"
                    textAnchor={lado}
                  >
                    {nombre}
                  </TextoSvg>
                </G>
              );
            })}
          </Svg>
        )}
      </View>

      <View style={s.leyenda}>
        <View style={s.leyendaItem}>
          <View style={[s.cuadro, { backgroundColor: colors.accent }]} />
          <Text style={s.leyendaTexto}>Actual</Text>
        </View>
        {anterior && (
          <View style={s.leyendaItem}>
            <View style={[s.cuadro, { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.textMuted }]} />
            <Text style={s.leyendaTexto}>Anterior</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  leyenda: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
  leyendaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cuadro: { width: 14, height: 14, borderRadius: 3 },
  leyendaTexto: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
});
