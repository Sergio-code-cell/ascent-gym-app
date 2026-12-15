import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as TextoSvg } from 'react-native-svg';
import { compacto } from '@/components/grafica-barras';
import type { PuntoProgreso } from '@/lib/estadisticas';
import { colocarPuntos, escalaBonita } from '@/lib/graficas';
import { colors, spacing } from '@/lib/theme';

const MARGENES = { izquierda: 44, derecha: 14, arriba: 12, abajo: 22 };

const fechaCorta = (t: number, conAnio: boolean) =>
  new Date(t)
    .toLocaleDateString('es-ES', conAnio ? { day: 'numeric', month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' })
    .replace(/\./g, '');

// Gráfica de línea con un punto por sesión. Al tocarla se elige el punto más cercano.
export function GraficaLinea({
  puntos,
  unidad,
  alto = 190,
  nombrePunto = ['sesión', 'sesiones'],
}: {
  puntos: PuntoProgreso[];
  unidad: string;
  alto?: number;
  nombrePunto?: [singular: string, plural: string]; // cómo se llama cada punto: "sesión", "registro"...
}) {
  const [ancho, setAncho] = useState(0);
  const [elegido, setElegido] = useState<number | null>(null);

  const valores = puntos.map((p) => p.y);
  const escala = escalaBonita(Math.min(...valores), Math.max(...valores), 3);
  const posiciones = ancho > 0 ? colocarPuntos(puntos, ancho, alto, MARGENES, escala) : [];
  const seleccion = elegido !== null && puntos[elegido] ? puntos[elegido] : null;

  const primero = puntos[0].x;
  const ultimo = puntos[puntos.length - 1].x;
  const variosAnios = new Date(primero).getFullYear() !== new Date(ultimo).getFullYear();

  function tocar(e: GestureResponderEvent) {
    if (posiciones.length === 0) return;
    const x = e.nativeEvent.locationX;
    let mejor = 0;
    for (let i = 1; i < posiciones.length; i++) {
      if (Math.abs(posiciones[i].px - x) < Math.abs(posiciones[mejor].px - x)) mejor = i;
    }
    setElegido(mejor);
  }

  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={s.leyenda} numberOfLines={1}>
        {seleccion
          ? `${fechaCorta(seleccion.x, true)} · ${+seleccion.y.toFixed(2)} ${unidad}`
          : `${puntos.length === 1 ? `1 ${nombrePunto[0]}` : `${puntos.length} ${nombrePunto[1]}`} · toca la gráfica`}
      </Text>
      <Pressable onPress={tocar} onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ height: alto }}>
        {ancho > 0 && (
          <Svg width={ancho} height={alto}>
            {escala.marcas.map((marca) => {
              const y = colocarPuntos([{ x: 0, y: marca }], ancho, alto, MARGENES, escala)[0].py;
              return (
                <G key={marca}>
                  <Line x1={MARGENES.izquierda} x2={ancho - MARGENES.derecha} y1={y} y2={y} stroke={colors.border} strokeWidth={1} />
                  <TextoSvg x={MARGENES.izquierda - 8} y={y + 4} fill={colors.textMuted} fontSize={11} textAnchor="end">
                    {compacto(marca)}
                  </TextoSvg>
                </G>
              );
            })}
            {posiciones.length > 1 && (
              <Polyline
                points={posiciones.map((p) => `${p.px},${p.py}`).join(' ')}
                fill="none"
                stroke={colors.accent}
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}
            {posiciones.map((p, i) => (
              <Circle
                key={i}
                cx={p.px}
                cy={p.py}
                r={i === elegido ? 6 : 4}
                fill={i === elegido ? colors.silver : colors.accent}
                stroke={colors.surface}
                strokeWidth={2}
              />
            ))}
            <TextoSvg x={MARGENES.izquierda} y={alto - 4} fill={colors.textMuted} fontSize={11} textAnchor="start">
              {fechaCorta(primero, variosAnios)}
            </TextoSvg>
            {puntos.length > 1 && (
              <TextoSvg x={ancho - MARGENES.derecha} y={alto - 4} fill={colors.textMuted} fontSize={11} textAnchor="end">
                {fechaCorta(ultimo, variosAnios)}
              </TextoSvg>
            )}
          </Svg>
        )}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  leyenda: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
});
