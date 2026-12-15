import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as TextoSvg } from 'react-native-svg';
import { compacto } from '@/components/grafica-barras';
import { mayuscula } from '@/lib/ejercicios';
import { numeroTexto } from '@/lib/estadisticas';
import { escalaBonita } from '@/lib/graficas';
import { colors, spacing } from '@/lib/theme';

export type LineaDato = { clave: string; color: string; valores: number[] };

const MARGENES = { izquierda: 34, derecha: 14, arriba: 10, abajo: 24 };
const MAX_ETIQUETAS = 4;

// Gráfica con una línea por cada músculo elegido. Los puntos de abajo (etiquetas) son comunes a todas las líneas.
// Al tocarla se elige el punto del tiempo más cercano y se ven los valores de cada línea.
export function GraficaMultilinea({
  etiquetas,
  tituloPunto,
  lineas,
  alto = 220,
}: {
  etiquetas: string[]; // una por punto del tiempo: "9 nov"
  tituloPunto: string[]; // texto largo al tocar un punto: "Semana del 9 nov"
  lineas: LineaDato[];
  alto?: number;
}) {
  const [ancho, setAncho] = useState(0);
  const [elegido, setElegido] = useState<number | null>(null);
  const n = etiquetas.length;

  const maximo = Math.max(0, ...lineas.flatMap((l) => l.valores));
  const escala = escalaBonita(0, Math.max(1, maximo), 3);

  // El eje x es por posición (los puntos están a la misma distancia). Una sola posición se centra.
  const util = Math.max(1, ancho - MARGENES.izquierda - MARGENES.derecha);
  const px = (i: number) => MARGENES.izquierda + (n <= 1 ? util / 2 : (i / (n - 1)) * util);
  const py = (valor: number) => {
    const utilY = Math.max(1, alto - MARGENES.arriba - MARGENES.abajo);
    return MARGENES.arriba + utilY - ((valor - escala.min) / (escala.max - escala.min || 1)) * utilY;
  };

  // Hasta 4 etiquetas repartidas por igual (la primera y la última siempre).
  const indicesEtiqueta: number[] = [];
  if (n <= MAX_ETIQUETAS) for (let i = 0; i < n; i++) indicesEtiqueta.push(i);
  else for (let k = 0; k < MAX_ETIQUETAS; k++) indicesEtiqueta.push(Math.round((k * (n - 1)) / (MAX_ETIQUETAS - 1)));

  const conPuntos = n <= 14;
  const punto = elegido !== null && elegido < n ? elegido : null;

  function tocar(e: GestureResponderEvent) {
    if (n === 0) return;
    const x = e.nativeEvent.locationX;
    let mejor = 0;
    for (let i = 1; i < n; i++) if (Math.abs(px(i) - x) < Math.abs(px(mejor) - x)) mejor = i;
    setElegido(mejor);
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={s.detalle}>
        {punto === null ? (
          <Text style={s.pista}>Toca la gráfica para ver cada punto</Text>
        ) : (
          <>
            <Text style={s.detalleTitulo} numberOfLines={1}>
              {tituloPunto[punto]}
            </Text>
            <View style={s.detalleValores}>
              {lineas.length === 0 ? (
                <Text style={s.pista}>Elige algún músculo de la lista</Text>
              ) : (
                lineas.map((l) => (
                  <View key={l.clave} style={s.detalleFila}>
                    <View style={[s.punto, { backgroundColor: l.color }]} />
                    <Text style={s.detalleTexto}>
                      {mayuscula(l.clave)} {numeroTexto(l.valores[punto] ?? 0)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </View>

      <Pressable onPress={tocar} onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ height: alto }}>
        {ancho > 0 && (
          <Svg width={ancho} height={alto}>
            {escala.marcas.map((marca) => (
              <G key={marca}>
                <Line
                  x1={MARGENES.izquierda}
                  x2={ancho - MARGENES.derecha}
                  y1={py(marca)}
                  y2={py(marca)}
                  stroke={colors.border}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
                <TextoSvg x={MARGENES.izquierda - 8} y={py(marca) + 4} fill={colors.textMuted} fontSize={11} textAnchor="end">
                  {compacto(marca)}
                </TextoSvg>
              </G>
            ))}

            {punto !== null && (
              <Line x1={px(punto)} x2={px(punto)} y1={MARGENES.arriba} y2={alto - MARGENES.abajo} stroke={colors.textMuted} strokeWidth={1} />
            )}

            {lineas.map((l) => (
              <G key={l.clave}>
                {n > 1 && (
                  <Polyline
                    points={l.valores.map((v, i) => `${px(i)},${py(v)}`).join(' ')}
                    fill="none"
                    stroke={l.color}
                    strokeWidth={2.5}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}
                {(conPuntos || n === 1) &&
                  l.valores.map((v, i) => <Circle key={i} cx={px(i)} cy={py(v)} r={3.5} fill={l.color} stroke={colors.surface} strokeWidth={1.5} />)}
                {punto !== null && <Circle cx={px(punto)} cy={py(l.valores[punto] ?? 0)} r={5} fill={l.color} stroke={colors.surface} strokeWidth={2} />}
              </G>
            ))}

            {indicesEtiqueta.map((i, k) => (
              <TextoSvg
                key={i}
                x={px(i)}
                y={alto - 6}
                fill={colors.textMuted}
                fontSize={11}
                textAnchor={k === 0 && n > 1 ? 'start' : k === indicesEtiqueta.length - 1 && n > 1 ? 'end' : 'middle'}
              >
                {etiquetas[i]}
              </TextoSvg>
            ))}
          </Svg>
        )}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  detalle: { minHeight: 38, gap: spacing.xs },
  detalleTitulo: { color: colors.text, fontSize: 13, fontWeight: '700' },
  detalleValores: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: 2 },
  detalleFila: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  detalleTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  punto: { width: 8, height: 8, borderRadius: 4 },
  pista: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
});
